import { registerApiRoute, type ContextWithMastra } from "@mastra/core/server";
import { z } from "zod";
import { SourceError } from "./contract.js";
import { sourceErrorStatus, type Sources } from "./index.js";

const feedQuery = z.object({
  sourceId: z.string().trim().min(1),
}).strict();

const searchBody = z.object({
  sourceId: z.string().trim().min(1),
  keyword: z.string().trim().min(1).max(200),
}).strict();

const detailBody = z.object({
  sourceId: z.string().trim().min(1),
  id: z.string().trim().min(1).max(64),
  token: z.string().trim().max(512).optional(),
}).strict();

const commentsBody = detailBody.omit({ token: true }).extend({ cursor: z.string().uuid() });

const sessionBody = z.object({
  sourceId: z.string().trim().min(1),
}).strict();

export function sourceRoutes(sources: Sources) {
  return [
    // 列出已注册来源及其最近已知状态。
    registerApiRoute("/navo/v1/sources", {
      method: "GET",
      handler: (c) => listSources(c, sources),
    }),
    // 读取来源的首页推荐列表。
    registerApiRoute("/navo/v1/feed", {
      method: "GET",
      handler: (c) => feed(c, sources),
    }),
    // 按来源检索关键词，返回统一条目。
    registerApiRoute("/navo/v1/search", {
      method: "POST",
      handler: (c) => search(c, sources),
    }),
    // 读取单条笔记详情，含正文、图片、标签、互动数和评论。
    registerApiRoute("/navo/v1/detail", {
      method: "POST",
      handler: (c) => detail(c, sources),
    }),
    // 在当前笔记会话中按游标继续读取评论。
    registerApiRoute("/navo/v1/comments", {
      method: "POST",
      handler: async c => {
        const input = commentsBody.safeParse(await c.req.json().catch(() => null));
        if (!input.success) return c.json({ error: "invalid_request" }, 400);
        const { sourceId, id, cursor } = input.data;
        if (!sources.has(sourceId)) return c.json({ error: "unknown_source" }, 404);
        try {
          return c.json(await sources.comments(sourceId, id, cursor, c.req.raw.signal));
        } catch (error) {
          return failure(c, error);
        }
      },
    }),
    // 打开指定内容源的扫码登录窗口并等待连接结果。
    registerApiRoute("/navo/v1/login", {
      method: "POST",
      handler: (c) => login(c, sources),
    }),
    // 退出指定内容源的登录会话。
    registerApiRoute("/navo/v1/logout", {
      method: "POST",
      handler: (c) => logout(c, sources),
    }),
  ];
}

async function listSources(c: ContextWithMastra, sources: Sources) {
  return c.json({ sources: await sources.list() });
}

async function feed(c: ContextWithMastra, sources: Sources) {
  const input = feedQuery.safeParse(c.req.query());
  if (!input.success) return c.json({ error: "invalid_request" }, 400);
  if (!sources.has(input.data.sourceId)) {
    return c.json({ error: "unknown_source" }, 404);
  }

  try {
    return c.json(await sources.feed(input.data.sourceId, c.req.raw.signal));
  } catch (error) {
    return failure(c, error);
  }
}

async function search(c: ContextWithMastra, sources: Sources) {
  const input = searchBody.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({ error: "invalid_request" }, 400);
  if (!sources.has(input.data.sourceId)) {
    return c.json({ error: "unknown_source" }, 404);
  }

  try {
    return c.json(await sources.search(
      input.data.sourceId,
      input.data.keyword,
      c.req.raw.signal,
    ));
  } catch (error) {
    return failure(c, error);
  }
}

async function detail(c: ContextWithMastra, sources: Sources) {
  const input = detailBody.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({ error: "invalid_request" }, 400);
  if (!sources.has(input.data.sourceId)) {
    return c.json({ error: "unknown_source" }, 404);
  }

  if (c.req.header("accept") === "application/x-ndjson") {
    const { sourceId, id, token } = input.data;
    const stop = new AbortController();
    const signal = AbortSignal.any([stop.signal, c.req.raw.signal]);
    const refresh = c.req.header("cache-control") === "no-cache";
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        function send(value: unknown) {
          if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(value) + "\n"));
        }
        try {
          const result = await sources.detail(sourceId, id, token, signal,
            partial => send({ ...partial, pendingComments: true }), refresh);
          send(result);
        } catch (error) {
          send({ error: error instanceof SourceError ? error.code : "source_unavailable" });
        } finally {
          if (!signal.aborted) controller.close();
        }
      },
      cancel() { stop.abort(); },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
  }
  try {
    return c.json(await sources.detail(
      input.data.sourceId,
      input.data.id,
      input.data.token || undefined,
      c.req.raw.signal,
    ));
  } catch (error) {
    return failure(c, error);
  }
}

async function login(c: ContextWithMastra, sources: Sources) {
  const input = sessionBody.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({ error: "invalid_request" }, 400);
  if (!sources.has(input.data.sourceId)) {
    return c.json({ error: "unknown_source" }, 404);
  }
  try {
    return c.json(await sources.login(input.data.sourceId, c.req.raw.signal));
  } catch (error) {
    return failure(c, error);
  }
}

async function logout(c: ContextWithMastra, sources: Sources) {
  const input = sessionBody.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return c.json({ error: "invalid_request" }, 400);
  if (!sources.has(input.data.sourceId)) {
    return c.json({ error: "unknown_source" }, 404);
  }
  try {
    await sources.logout(input.data.sourceId);
    return c.json({ sourceId: input.data.sourceId });
  } catch (error) {
    return failure(c, error);
  }
}

function failure(c: ContextWithMastra, error: unknown) {
  if (error instanceof SourceError) {
    return c.json({ error: error.code }, sourceErrorStatus(error.code));
  }
  console.error("[sources] request failed", error);
  return c.json({ error: "source_unavailable" }, 502);
}
