import { isDeepStrictEqual } from "node:util";
import type { Agent, MessageList } from "@mastra/core/agent";
import { alias, Candidates } from "../mastra/tools/sources.js";
import { postSchema, snapshot } from "./references.js";
import { z } from "zod";

export type ChatPart = z.infer<typeof partSchema>;
type StoredContent = { parts?: unknown[]; content?: string; metadata?: Record<string, unknown> };

const partSchema = z.discriminatedUnion("type", [
  postSchema,
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("reasoning"), text: z.string().min(1) }),
  z.object({ type: z.literal("summary"), text: z.string() }),
  z.object({ type: z.literal("tool-call"), id: z.string(), name: z.string(), args: z.unknown() }),
  z.object({ type: z.literal("tool-result"), id: z.string(), name: z.string(), result: z.unknown() }),
]);
const transcript = z.array(partSchema).min(1);
const invocation = z.object({
  type: z.literal("tool-invocation"),
  toolInvocation: z.object({
    toolCallId: z.string(), toolName: z.string(), state: z.string(), args: z.unknown(), result: z.unknown().optional(),
  }),
});

export async function saveTranscript(agent: Agent, list: MessageList, parts: ChatPart[], candidates: Candidates, checkpoint = false, pendingId?: string) {
  if (!parts.length) return;
  const responses = list.get.response.db().filter(message => message.role === "assistant");
  const input = list.get.input.db().filter(message => message.role === "user");
  const question = input.at(-1);
  if (responses.length > 1 || !question || (!responses.length && !checkpoint)) throw new Error("Invalid assistant response");
  const response = responses[0] ?? {
    ...question, role: "assistant" as const, id: question.id + ":partial", createdAt: new Date(),
    content: { format: 2 as const, parts: [{ type: "text" as const, text: "[已中断]" }], metadata: {} },
  };
  const { id, content } = response;
  const memory = await agent.getMemory();
  const store = await memory?.storage.getStore("memory");
  if (!store) throw new Error("Chat storage unavailable");
  const bindings = [...candidates.changed].map(ref => {
    const post = snapshot(candidates.get(ref)!, ref);
    if (!post.success) throw new Error("Invalid candidate");
    return { ref, entry: post.data.entry };
  });
  const saved = { ...content, metadata: {
    ...content.metadata, navoPartsV1: structuredClone(parts), navoRefsV1: bindings,
  } };
  if (checkpoint) {
    await store.saveMessages({ messages: [...input, { ...response, content: saved }] });
    if (!responses.length) return id;
  } else {
    const updated = await store.updateMessages({ messages: [{ id, content: saved }] });
    if (!updated.some(message => message.id === id)) throw new Error("Assistant message missing");
  }
  if (pendingId === question.id + ":partial" && pendingId !== id) await store.deleteMessages([pendingId]);
  return undefined;
}

type HistoryRow = {
  id: string;
  role: string;
  content: string | StoredContent;
};

function distinctReplies<T extends HistoryRow>(messages: T[], following?: HistoryRow) {
  return messages.filter((row, index) => {
    if (row.role !== "assistant" || !row.id.endsWith(":partial") || typeof row.content === "string") return true;
    const next = messages[index + 1] ?? following;
    if (next?.role !== "assistant" || next.id.endsWith(":partial") || typeof next.content === "string") return true;
    const partial = row.content.metadata?.navoPartsV1;
    const complete = next.content.metadata?.navoPartsV1;
    return !Array.isArray(partial) || !partial.length || !Array.isArray(complete)
      || !isDeepStrictEqual(partial, complete.slice(0, partial.length));
  });
}

export function visibleMessages(messages: HistoryRow[], following?: HistoryRow) {
  return distinctReplies(messages, following).flatMap(({ id, role, content }) => {
    if (role !== "user" && role !== "assistant") return [];
    const parts = typeof content === "string"
      ? [{ type: "text" as const, text: content }]
      : visibleParts(content, role === "assistant");
    return parts.length ? [{ id, role, content: { parts } }] : [];
  });
}

function visibleParts(content: StoredContent, assistant: boolean) {
  if (assistant) {
    const saved = transcript.safeParse(content.metadata?.navoPartsV1);
    if (saved.success) return saved.data;
  }
  const parts: ChatPart[] = [];
  const results: ChatPart[] = [];
  for (const raw of content.parts ?? []) {
    if (raw && typeof raw === "object" && "type" in raw && raw.type === "step-start") {
      parts.push(...results.splice(0));
      continue;
    }
    const part = partSchema.safeParse(raw);
    if (part.success && part.data.type !== "reasoning" && (assistant || part.data.type === "text")) {
      parts.push(...results.splice(0), part.data);
      continue;
    }
    if (!assistant) continue;
    const tool = invocation.safeParse(raw);
    if (!tool.success) continue;
    const { toolCallId: id, toolName: name, state, args, result } = tool.data.toolInvocation;
    parts.push({ type: "tool-call", id, name, args });
    if (state === "result") results.push({ type: "tool-result", id, name, result });
  }
  parts.push(...results);
  if (!parts.some(part => part.type === "text") && content.content) {
    parts.push({ type: "text", text: content.content });
  }
  return parts;
}

const bindingsSchema = z.array(postSchema.pick({ ref: true, entry: true }).required());
const legacyResult = z.object({
  ref: z.string(), sourceId: z.string(), id: z.string(), title: z.string(),
  url: z.httpUrl(), type: postSchema.shape.entry.shape.type,
  author: z.string().optional(), publishedAt: z.string().optional(),
  stats: postSchema.shape.entry.shape.stats,
});

const fetched = z.object({
  ref: alias, sourceId: z.string(), description: z.string().optional(), tags: z.array(z.string()).optional(),
  comments: z.array(z.object({ author: z.string().optional(), content: z.string(), likes: z.number().optional() })).optional(),
});

export async function restoreCandidates(agent: Agent, threadId: string, resourceId: string, signal: AbortSignal) {
  const candidates = new Candidates();
  const memory = await agent.getMemory();
  if (!memory) throw new Error("Missing memory");
  const store = await memory.storage.getStore("memory");
  const orders: string[][] = [];
  function indexFetch(ref: string, messageId: string, callId: string, original: string) {
    candidates.previous.set(ref, async () => {
      const result = await store?.listMessagesById({ messageIds: [messageId] });
      const message = result?.messages[0];
      if (!message || message.threadId !== threadId || message.resourceId !== resourceId) return;
      const part = visibleParts(message.content, true).find(p => p.type === "tool-result" && p.id === callId);
      if (part?.type !== "tool-result" || !Array.isArray(part.result)) return;
      const parsed = fetched.safeParse(part.result.find(item => item?.ref === original));
      if (!parsed.success || parsed.data.sourceId !== candidates.get(ref)?.sourceId) return;
      const { description, tags, comments } = parsed.data;
      return { description, tags, comments };
    });
  }
  let deferred: Awaited<ReturnType<typeof memory.recall>>["messages"][number] | undefined;
  for (let page = 0; ; page++) {
    signal.throwIfAborted();
    const { messages, hasMore } = await memory.recall({
      threadId, resourceId, page, perPage: 50, orderBy: { field: "createdAt", direction: "ASC" },
    });
    signal.throwIfAborted();
    const rows = deferred ? [deferred, ...messages] : [...messages];
    deferred = hasMore && rows.at(-1)?.id.endsWith(":partial") ? rows.pop() : undefined;
    for (const message of distinctReplies(rows)) {
      if (message.role !== "assistant") continue;
      const bindings = message.content.metadata?.navoRefsV1;
      if (bindings !== undefined) {
        for (const { ref, entry } of bindingsSchema.parse(bindings)) candidates.restore(ref, entry);
      }
      const order: string[] = [];
      for (const part of visibleParts(message.content, true)) {
        if (part.type === "post") {
          const ref = part.ref ?? candidates.add(part.entry);
          candidates.restore(ref, part.entry);
          if (part.display !== "inline") order.push(ref);
        }
        if (part.type !== "tool-result" || !["search", "fetch"].includes(part.name) || !Array.isArray(part.result)) continue;
        for (const raw of part.result) {
          if (!raw || raw.error || raw.historical || !alias.safeParse(raw.ref).success) continue;
          let ref = raw.ref;
          if (bindings === undefined) {
            const parsed = legacyResult.safeParse(raw);
            if (!parsed.success) continue;
            const { author, ...entry } = parsed.data;
            ref = candidates.add({ ...entry, author: author ? { name: author } : undefined });
          }
          if (part.name === "fetch" && (raw.description || raw.comments?.length) && candidates.get(ref)) {
            indexFetch(ref, message.id, part.id, raw.ref);
          }
        }
      }
      if (order.length) orders.push(order);
    }
    if (!hasMore) break;
  }
  candidates.changed.clear();
  return { candidates, orders: orders.slice(-3) };
}
