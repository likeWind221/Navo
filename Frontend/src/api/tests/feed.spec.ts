import { afterEach, describe, expect, it } from "vitest";
import { HttpError } from "../client.js";
import { FeedResponseError, requestFeed, type FeedSnapshotV1 } from "../feed.js";

const snapshot: FeedSnapshotV1 = {
  source: { id: "xiaohongshu", name: "小红书", mode: "example", authorization: "not-connected" },
  entries: [{
    id: "ex-1",
    title: "标题",
    summary: "摘要",
    author: "作者",
    date: "2026-02-11",
    topic: "知识管理",
    exampleCover: 2,
  }],
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function stubFetch(respond: (url: string, init?: RequestInit) => Response): { calls: string[]; bodies: (string | null)[] } {
  const calls: string[] = [];
  const bodies: (string | null)[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(String(input));
    bodies.push(typeof init?.body === "string" ? init.body : null);
    return respond(String(input), init);
  }) as typeof fetch;
  return { calls, bodies };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("requestFeed", () => {
  it("本地缓存走 GET /feed/cache", async () => {
    const calls = stubFetch(() => json(snapshot)).calls;
    await expect(requestFeed({ cache: true }, new AbortController().signal)).resolves.toEqual(snapshot);
    expect(calls).toEqual(["/api/v1/feed/cache"]);
  });

  it("关键词搜索走 POST /feed/search 并带上 keyword", async () => {
    const { calls, bodies } = stubFetch(() => json(snapshot));
    await requestFeed({ keyword: "视频" }, new AbortController().signal);
    expect(calls).toEqual(["/api/v1/feed/search"]);
    expect(bodies).toEqual(['{"keyword":"视频"}']);
  });

  it("结构不合法时抛出 FeedResponseError，而不是把脏数据交给页面", async () => {
    stubFetch(() => json({ source: snapshot.source, entries: [{ id: "x" }] }));
    await expect(requestFeed({ cache: true }, new AbortController().signal)).rejects.toBeInstanceOf(FeedResponseError);
  });

  it("日期格式不合规同样拒绝", async () => {
    stubFetch(() => json({ ...snapshot, entries: [{ ...snapshot.entries[0], date: "2026/02/11" }] }));
    await expect(requestFeed({ cache: true }, new AbortController().signal)).rejects.toBeInstanceOf(FeedResponseError);
  });

  it("exampleCover 越界属于无效数据", async () => {
    stubFetch(() => json({ ...snapshot, entries: [{ ...snapshot.entries[0], exampleCover: 9 }] }));
    await expect(requestFeed({ cache: true }, new AbortController().signal)).rejects.toBeInstanceOf(FeedResponseError);
  });

  it("Host 的 ApiFailure 原样冒泡为 HttpError", async () => {
    stubFetch(() => json({ code: "authorization-required", message: "需要重新授权。" }, 403));
    const error = await requestFeed({ keyword: "视频" }, new AbortController().signal).catch((value: unknown) => value);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).failure.code).toBe("authorization-required");
  });

  it("把取消信号传给 fetch", async () => {
    let received: AbortSignal | undefined;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      received = init?.signal ?? undefined;
      return json(snapshot);
    }) as typeof fetch;
    const controller = new AbortController();
    await requestFeed({ cache: true }, controller.signal);
    expect(received).toBe(controller.signal);
  });
});
