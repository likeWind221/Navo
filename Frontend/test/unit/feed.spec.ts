import { afterEach, describe, expect, it } from "vitest";
import { HttpError, api, requestFailure } from "../../src/api/api.js";
import { FeedResponseError, requestFeed, type FeedSnapshotV1 } from "../../src/api/feed.js";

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

afterEach(() => {
  delete api.defaults.baseURL;
  delete api.defaults.env;
});

function stubFetch(respond: (request: Request) => Response): { calls: string[]; bodies: (string | null)[] } {
  const calls: string[] = [];
  const bodies: (string | null)[] = [];
  api.defaults.baseURL = "http://navo.test";
  api.defaults.env = {
    fetch: async input => {
      const request = input as Request;
      calls.push(new URL(request.url).pathname);
      bodies.push(request.body === null ? null : await request.clone().text());
      return respond(request);
    },
  };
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

  it("首页推荐走真实来源路径，并保留后端提供的展示字段", async () => {
    stubFetch(request => {
      expect(request.method).toBe("GET");
      expect(new URL(request.url).pathname + new URL(request.url).search).toBe("/navo/v1/feed?sourceId=xiaohongshu");
      return json({
        sourceId: "xiaohongshu",
        entries: [{ id: "note-1", title: "真实推荐", url: "https://www.xiaohongshu.com/explore/note-1" }],
      });
    });
    await expect(requestFeed({ recommendations: true }, new AbortController().signal)).resolves.toMatchObject({
      source: { mode: "connected" },
      entries: [{ id: "note-1", title: "真实推荐", originalUrl: "https://www.xiaohongshu.com/explore/note-1" }],
    });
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
    const controller = new AbortController();
    let cancelled = false;
    stubFetch(request => {
      controller.abort();
      cancelled = request.signal.aborted;
      return json(snapshot);
    });
    const error = await requestFeed({ cache: true }, controller.signal).catch((value: unknown) => value);
    expect(cancelled).toBe(true);
    expect(requestFailure(error).code).toBe("cancelled");
  });
});
