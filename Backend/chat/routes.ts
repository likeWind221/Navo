import { registerApiRoute, type ContextWithMastra } from "@mastra/core/server";
import type { MastraMemory } from "@mastra/core/memory";
import { modelChoice } from "../models/index.js";
import { chatSource } from "../mastra/tools/sources.js";
import { z } from "zod";
import { fromLocalPage } from "../mastra/origin.js";
import { chatTurns, type SelectModel } from "./turn.js";
import { visibleMessages } from "./history.js";

import { hostIdentity } from "../mastra/identity.js";
import type { Sources } from "../sources/index.js";

export function chatRoutes(selectModel: SelectModel, sources?: Sources) {
  let active: ReturnType<typeof chatTurns> | undefined;
  let activeRevision = -1;
  function scope(fn: (c: ContextWithMastra, resource: string, turns: ReturnType<typeof chatTurns>) => Promise<Response> | Response) {
    return async (c: ContextWithMastra) => {
      const resource = hostIdentity.resource(c.req.header("x-navo-chat"));
      if (!resource || !fromLocalPage(c.req.raw)) return c.json({ error: "identity_changed" }, 403);
      const snapshot = hostIdentity.current();
      if (!active || activeRevision !== snapshot.revision) {
        activeRevision = snapshot.revision;
        active = chatTurns(resource, selectModel, sources);
      }
      const response = await fn(c, resource, active);
      if (snapshot.signal.aborted) return c.json({ error: "identity_changed" }, 409);
      return response;
    };
  }

  return [
    // 新建会话。
    registerApiRoute("/navo/v1/chat/threads", { method: "POST", handler: scope(createThread) }),
    // 分页列出会话。
    registerApiRoute("/navo/v1/chat/threads", { method: "GET", handler: scope(listThreads) }),
    // 读取指定会话的历史消息。
    registerApiRoute("/navo/v1/chat/threads/:threadId/messages", {
      method: "GET",
      handler: scope(listMessages),
    }),
    // 发送用户消息，流式返回回复。
    registerApiRoute("/navo/v1/chat/threads/:threadId/turns/:turnId", {
      method: "POST",
      handler: scope(sendMessage),
    }),
    // 取消指定会话中正在执行的一轮。
    registerApiRoute("/navo/v1/chat/threads/:threadId/turns/:turnId/cancel", {
      method: "POST",
      handler: scope((c, _, turns) => cancelTurn(c, turns)),
    }),
  ];
}

const createBody = z.object({ title: z.string().trim().min(1).max(160).optional() }).strict();
const sendBody = z.object({
  source: chatSource.optional(),
  choice: modelChoice.partial({ provider: true }).optional(),
  message: z.string().min(1).max(16_000).refine((message) => message.trim().length > 0),
}).strict();
const pageIndex = z.coerce.number().int().nonnegative().max(100_000);
const turnIdSchema = z.uuid();

async function createThread(c: ContextWithMastra, resource: string) {
  const input = createBody.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({ error: "invalid_thread" }, 400);
  const memory = await getMemory(c.get("mastra").getAgentById("assistant"));
  const thread = await memory.createThread({ resourceId: resource, title: input.data.title });
  return c.json(thread, 201);
}

async function listThreads(c: ContextWithMastra, resource: string) {
  const page = pageIndex.safeParse(c.req.query("page") ?? 0);
  if (!page.success) return c.json({ error: "invalid_page" }, 400);
  const memory = await getMemory(c.get("mastra").getAgentById("assistant"));
  return c.json(await memory.listThreads({
    filter: { resourceId: resource },
    page: page.data,
    perPage: 50,
    orderBy: { field: "updatedAt", direction: "DESC" },
  }));
}

async function listMessages(c: ContextWithMastra, resource: string) {
  const page = pageIndex.safeParse(c.req.query("page") ?? 0);
  if (!page.success) return c.json({ error: "invalid_page" }, 400);
  const memory = await getMemory(c.get("mastra").getAgentById("assistant"));
  const threadId = c.req.param("threadId");
  if (!threadId || !await ownsThread(memory, threadId, resource)) return c.json({ error: "thread_not_found" }, 404);
  const history = await memory.recall({
    threadId,
    resourceId: resource,
    page: page.data,
    perPage: 50,
  });
  const following = page.data > 0 && history.messages.at(-1)?.id.endsWith(":partial")
    ? (await memory.recall({ threadId, resourceId: resource, page: page.data - 1, perPage: 50 })).messages[0]
    : undefined;
  return c.json({ ...history, messages: visibleMessages(history.messages, following) });
}

async function sendMessage(c: ContextWithMastra, resource: string, turns: ReturnType<typeof chatTurns>) {
  if (!fromLocalPage(c.req.raw)) {
    return c.json({ code: "forbidden-origin", message: "聊天仅供当前 Navo 页面使用。" }, 403);
  }
  const input = sendBody.safeParse(await c.req.json().catch(() => null));
  const turnId = turnIdSchema.safeParse(c.req.param("turnId"));
  if (!input.success || !turnId.success) return c.json({ error: "invalid_turn" }, 400);
  const agent = c.get("mastra").getAgentById("assistant");
  const memory = await getMemory(agent);
  const threadId = c.req.param("threadId");
  if (!threadId || !await ownsThread(memory, threadId, resource)) return c.json({ error: "thread_not_found" }, 404);
  if (hostIdentity.resource(c.req.header("x-navo-chat")) !== resource) return c.json({ error: "identity_changed" }, 409);
  return turns.send(agent, threadId, turnId.data, input.data.message, c.req.raw.signal, input.data.choice, input.data.source);
}

function cancelTurn(c: ContextWithMastra, turns: ReturnType<typeof chatTurns>) {
  const threadId = c.req.param("threadId");
  const turnId = c.req.param("turnId");
  return threadId && turnId && turns.cancel(threadId, turnId)
    ? c.json({ status: "cancelling" }, 202)
    : c.json({ error: "active_turn_not_found" }, 404);
}

async function getMemory(agent: { getMemory(): Promise<MastraMemory | undefined> }) {
  const memory = await agent.getMemory();
  if (!memory) throw new Error("Assistant memory is not configured.");
  return memory;
}

async function ownsThread(memory: MastraMemory, threadId: string, resource: string) {
  return (await memory.getThreadById({ threadId }))?.resourceId === resource;
}
