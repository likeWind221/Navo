import { afterEach, describe, expect, it, vi } from "vitest";
import { parseFeedSnapshot, type FeedEntryV1 } from "../../shared/http/feed.js";
import { createApp } from "../../src/app.js";
import { createExampleFeed } from "../../src/feed/example.js";
import { FeedService, type ContentSourceConnector } from "../../src/feed/index.js";
import { createHttpHost } from "../../src/server.js";
import { MEMORY_STORAGE } from "../helpers/storage.js";

const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0).reverse()) await close();
});

const url = "/api/v1/feed";
const headers = { authorization: "Bearer owner" };

async function host(feed?: FeedService) {
  const app = await createApp({ storage: MEMORY_STORAGE, node: { session: { model: { provider: "deepseek", model: "deepseek-chat" } } } });
  cleanup.push(() => app.close());
  const server = createHttpHost(app, {
    authenticate: token => token === "owner" ? token : undefined,
    mayAccessProject: () => false,
    ...(feed === undefined ? {} : { feed }),
  });
  cleanup.push(() => server.close());
  return {
    server,
    search: (payload: Record<string, unknown>) => server.inject({ method: "POST", url: `${url}/search`, headers, payload }),
    cache: () => server.inject({ url: `${url}/cache`, headers }),
  };
}

describe("Discover Feed HTTP", () => {
  it("serves examples and cached entries through authenticated v1 paths without a model binding", async () => {
    const { server, search, cache } = await host();
    expect((await server.inject(`${url}/cache`)).statusCode).toBe(401);
    const seeded = await cache();
    expect(seeded.statusCode).toBe(200);
    expect(parseFeedSnapshot(seeded.json()).entries.map(entry => entry.id)).toEqual(["workflow", "notes", "library"]);
    const matching = await search({ keyword: "  AI 视频  " });
    expect(matching.statusCode).toBe(200);
    const snapshot = parseFeedSnapshot(matching.json());
    expect(snapshot.source).toMatchObject({ id: "xiaohongshu", mode: "example", authorization: "not-connected" });
    expect(snapshot.entries.map(entry => entry.id)).toEqual(["editing"]);
    const empty = await search({ keyword: "这条内容不存在" });
    expect(empty.statusCode).toBe(200);
    expect(parseFeedSnapshot(empty.json()).entries).toEqual([]);
    expect(parseFeedSnapshot((await cache()).json()).entries.map(entry => entry.id)).toEqual(["workflow", "notes", "library", "editing"]);
    expect(parseFeedSnapshot((await search({ keyword: "" })).json()).entries).toHaveLength(6);
    for (const payload of [{}, { keyword: 0 }, { keyword: "a".repeat(201) }, { keyword: "a", extra: true }]) {
      const invalid = await search(payload);
      expect(invalid.statusCode).toBe(400);
      expect(invalid.json()).toMatchObject({ code: "invalid-request" });
    }
  });

  it("deduplicates by source entry ID, preserves cache on failure and retries with a fresh query", async () => {
    const { source, entries } = createExampleFeed().cached();
    const first = entries[0]!;
    const updated = { ...first, title: "更新后的笔记" };
    const run = vi.fn<ContentSourceConnector["search"]>()
      .mockResolvedValueOnce([first, { ...first, title: "重复笔记" }])
      .mockRejectedValueOnce(new Error("private provider error"))
      .mockResolvedValueOnce([updated]);
    const { search, cache } = await host(new FeedService({ source: () => source, search: run }));
    expect(parseFeedSnapshot((await search({ keyword: "工作流" })).json()).entries).toEqual([first]);
    const failure = await search({ keyword: "工作流" });
    expect(failure.statusCode).toBe(503);
    expect(failure.json()).toMatchObject({ code: "source-unavailable", details: { retryable: true } });
    expect(failure.body).not.toContain("private provider error");
    expect(parseFeedSnapshot((await cache()).json()).entries).toEqual([first]);
    expect(run).toHaveBeenCalledTimes(2);
    expect(parseFeedSnapshot((await search({ keyword: "工作流" })).json()).entries).toEqual([updated]);
    expect(parseFeedSnapshot((await cache()).json()).entries).toEqual([updated]);
    expect(run).toHaveBeenCalledTimes(3);
  });

  it("reports expired authorization while allowing cached reads", async () => {
    const { source, entries } = createExampleFeed().cached();
    const run = vi.fn<ContentSourceConnector["search"]>();
    const { search, cache } = await host(new FeedService({
      source: () => ({ ...source, mode: "connected", authorization: "expired" }), search: run,
    }, entries));
    const rejected = await search({ keyword: "工作流" });
    expect(rejected.statusCode).toBe(403);
    expect(rejected.json()).toMatchObject({ code: "authorization-required", details: { retryable: false } });
    expect(run).not.toHaveBeenCalled();
    const snapshot = parseFeedSnapshot((await cache()).json());
    expect(snapshot.source.authorization).toBe("expired");
    expect(snapshot.entries).toEqual(entries);
  });

  it("keeps cancelled or invalid connector output out of the cache", async () => {
    const { source, entries } = createExampleFeed().cached();
    const pending = Promise.withResolvers<readonly FeedEntryV1[]>();
    const run = vi.fn<ContentSourceConnector["search"]>().mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce([{ ...entries[0]!, exampleCover: -1 }]);
    const feed = new FeedService({ source: () => source, search: run });
    const controller = new AbortController();
    const attempt = feed.search("工作流", controller.signal);
    controller.abort();
    pending.resolve(entries);
    await expect(attempt).rejects.toHaveProperty("name", "AbortError");
    await expect(feed.search("工作流", new AbortController().signal)).resolves.toEqual({ type: "source-unavailable" });
    expect(feed.cached().entries).toEqual([]);
  });
});
