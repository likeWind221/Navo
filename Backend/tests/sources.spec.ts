import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDetailCache } from "../sources/cache.js";
import { setTimeout as delay } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import {
  SourceError,
  type Source,
  type SourceDetail,
  type SourceEntry,
} from "../sources/contract.js";
import { createSources, sourceErrorStatus } from "../sources/index.js";

const signal = new AbortController().signal;

const note: SourceEntry = {
  id: "note-1",
  title: "标题",
  type: "note",
  url: "https://www.xiaohongshu.com/explore/note-1",
};

const detail: SourceDetail = {
  ...note,
  description: "正文",
  images: ["https://img.example/1.jpg"],
  stats: { likes: 18 },
};

function fakeSource(overrides: Partial<Source> = {}): Source {
  return {
    id: "fake",
    describe: async () => ({
      id: "fake",
      name: "Fake",
      capabilities: ["feed", "search", "detail"],
      status: "authorized",
    }),
    feed: async () => [],
    search: async () => [],
    detail: async id => ({ ...detail, id }),
    ...overrides,
  };
}

describe("sources", () => {
  it("shares active reads, detaches one caller and never logs search text", async () => {
    const feed = vi.fn(async () => [note]);
    const search = vi.fn(async () => [note]);
    const report = vi.fn();
    const service = createSources([fakeSource({ feed, search })], { report });
    const cancel = new AbortController();
    const first = service.search("fake", "private query", cancel.signal);
    const second = service.search("fake", "private query", signal);
    cancel.abort();
    await expect(first).rejects.toBeDefined();
    await expect(second).resolves.toMatchObject({ keyword: "private query" });
    expect(search).toHaveBeenCalledTimes(1);
    await service.search("fake", "private query", signal);
    expect(search).toHaveBeenCalledTimes(2);
    await Promise.all([service.feed("fake", signal), service.feed("fake", signal)]);
    expect(feed).toHaveBeenCalledTimes(1);
    expect(report.mock.calls.filter(([event]) => event.outcome === "joined")).toHaveLength(2);
    expect(JSON.stringify(report.mock.calls)).not.toContain("private query");
  });

  it("does not share results across account changes", async () => {
    const feed = vi.fn(async () => [note]);
    const service = createSources([fakeSource({ feed, logout: async () => {}, login: async () => {} })]);
    await Promise.all([service.feed("fake", signal), service.logout("fake"),
      service.login("fake", signal), service.feed("fake", signal)]);
    expect(feed).toHaveBeenCalledTimes(2);
  });

  it("blocks queued and future reads until disconnect after verification", async () => {
    const feed = vi.fn(async () => []);
    const error = new SourceError("source_verification_required");
    const service = createSources([fakeSource({
      feed, search: async () => { throw error; }, logout: async () => {},
    })]);
    await Promise.all([
      expect(service.search("fake", "q", signal)).rejects.toBe(error),
      expect(service.feed("fake", signal)).rejects.toMatchObject({ code: error.code }),
    ]);
    await expect(service.feed("fake", signal)).rejects.toMatchObject({ code: error.code });
    expect(feed).not.toHaveBeenCalled();
    await service.logout("fake");
    await service.feed("fake", signal);
    expect(feed).toHaveBeenCalledTimes(1);
  });

  it("aggregates authorized search sources and keeps equal ids distinct", async () => {
    const connector = (id: string, authorized: boolean) => fakeSource({
      id,
      describe: async () => ({ id, name: id, capabilities: ["search"], status: authorized ? "authorized" : "expired" }),
      search: async () => [note],
    });
    const service = createSources([connector("a", true), connector("b", false), connector("c", true)]);
    expect((await service.searchAll("test", signal)).map(entry => entry.sourceId)).toEqual(["a", "c"]);
  });

  it("spaces consecutive details 1.5 seconds apart after completion", async () => {
    const service = createSources([fakeSource()], { intervalMs: 3000, detailIntervalMs: 1500 });
    await service.detail("fake", "first", undefined, signal);
    const start = Date.now();
    await service.detail("fake", "second", undefined, signal);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(1490);
    expect(elapsed).toBeLessThan(2900);
  });

  it("cancels a queued detail during the read interval", async () => {
    const read = vi.fn(async () => detail);
    const service = createSources([fakeSource({ detail: read })], { intervalMs: 3000 });
    await service.search("fake", "test", signal);
    await expect(service.detail("fake", note.id, undefined, AbortSignal.timeout(20))).rejects.toThrow();
    expect(read).not.toHaveBeenCalled();
  });

  it("lists registered sources and adds sourceId to results", async () => {
    const service = createSources([fakeSource({ search: async () => [note] })]);

    expect(service.has("fake")).toBe(true);
    expect(await service.list()).toEqual([{
      id: "fake",
      name: "Fake",
      capabilities: ["feed", "search", "detail"],
      status: "authorized",
    }]);

    const result = await service.search("fake", "Mastra", signal);
    expect(result.sourceId).toBe("fake");
    expect(result.keyword).toBe("Mastra");
    expect(result.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(result.fetchedAt).toMatch(/Z$/);
    expect(result.entries).toEqual([{ ...note, sourceId: "fake" }]);
  });

  it("serializes searches for the same source", async () => {
    let active = 0;
    let maximum = 0;
    const service = createSources([fakeSource({
      search: async () => {
        active += 1;
        maximum = Math.max(maximum, active);
        await delay(30);
        active -= 1;
        return [];
      },
    })]);

    await Promise.all([
      service.search("fake", "one", signal),
      service.search("fake", "two", signal),
      service.search("fake", "three", signal),
    ]);

    expect(maximum).toBe(1);
  });

  it("removes an aborted request from the queue", async () => {
    let calls = 0;
    const service = createSources([fakeSource({
      search: async () => {
        calls += 1;
        await delay(30);
        return [];
      },
    })]);

    const first = service.search("fake", "one", signal);
    const controller = new AbortController();
    const second = service.search("fake", "two", controller.signal);
    controller.abort();

    await expect(second).rejects.toBeDefined();
    await first;
    expect(calls).toBe(1);
  });

  it("maps timeouts to source_timeout", async () => {
    const service = createSources([fakeSource({
      search: (_keyword, searchSignal) => new Promise((_, reject) => {
        searchSignal.addEventListener("abort", () => reject(searchSignal.reason), { once: true });
      }),
    })], { timeoutMs: 10 });

    await expect(service.search("fake", "one", signal)).rejects.toMatchObject({
      code: "source_timeout",
    });
  });

  it("passes connector errors through and wraps unexpected failures", async () => {
    const loginRequired = new SourceError("source_login_required");
    const forced = createSources([fakeSource({
      search: async () => { throw loginRequired; },
    })]);
    await expect(forced.search("fake", "one", signal)).rejects.toBe(loginRequired);

    const broken = createSources([fakeSource({
      search: async () => { throw new Error("browser crashed"); },
    })]);
    await expect(broken.search("fake", "one", signal)).rejects.toMatchObject({
      code: "source_unavailable",
    });
  });

  it("releases the queue after a failed search", async () => {
    let calls = 0;
    const service = createSources([fakeSource({
      search: async () => {
        calls += 1;
        if (calls === 1) throw new SourceError("source_unavailable");
        return [];
      },
    })]);

    await expect(service.search("fake", "one", signal)).rejects.toBeDefined();
    await expect(service.search("fake", "two", signal)).resolves.toMatchObject({
      keyword: "two",
    });
    expect(calls).toBe(2);
  });

  it("dispatches feed and detail with sourceId added", async () => {
    const calls: string[] = [];
    const service = createSources([fakeSource({
      feed: async () => { calls.push("feed"); return [note]; },
      detail: async (id, token) => {
        calls.push(`detail:${id}:${token ?? "-"}`);
        return detail;
      },
    })]);

    const feed = await service.feed("fake", signal);
    expect(feed.sourceId).toBe("fake");
    expect(feed.fetchedAt).toMatch(/Z$/);
    expect(feed.entries).toEqual([{ ...note, sourceId: "fake" }]);

    const result = await service.detail("fake", "note-1", "token-1", signal);
    expect(result.entry).toEqual({ ...detail, sourceId: "fake" });
    expect(result.fetchedAt).toMatch(/Z$/);
    expect(calls).toEqual(["feed", "detail:note-1:token-1"]);
  });

  it("serializes feed, search, and detail and signals idle when the queue drains", async () => {
    let active = 0;
    let maximum = 0;
    const onIdle = vi.fn();
    const track = async () => {
      expect(onIdle).not.toHaveBeenCalled();
      active += 1;
      maximum = Math.max(maximum, active);
      await delay(20);
      active -= 1;
    };
    const service = createSources([fakeSource({
      feed: async () => { await track(); return []; },
      search: async () => { await track(); return []; },
      detail: async () => { await track(); return detail; },
      onIdle,
    })]);

    await Promise.all([
      service.feed("fake", signal),
      service.search("fake", "one", signal),
      service.detail("fake", "note-1", undefined, signal),
    ]);

    expect(maximum).toBe(1);
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  it("finishes running reads before logout and queues login behind it", async () => {
    const calls: string[] = [];
    const service = createSources([fakeSource({
      feed: async () => {
        await delay(20);
        calls.push("feed");
        return [];
      },
      logout: async () => { calls.push("logout"); },
      login: async () => { calls.push("login"); },
    })]);

    const feed = service.feed("fake", signal);
    const logout = service.logout("fake");
    const login = service.login("fake", signal);
    await Promise.all([feed, logout, login]);
    expect(calls).toEqual(["feed", "logout", "login"]);
    await expect(login).resolves.toMatchObject({ status: "authorized" });
  });

  it("closes every source once", async () => {
    const closeA = vi.fn(async () => undefined);
    const closeB = vi.fn(async () => undefined);
    const service = createSources([
      fakeSource({ id: "a", close: closeA }),
      fakeSource({ id: "b", close: closeB }),
    ]);

    await service.close();
    await service.close();

    expect(closeA).toHaveBeenCalledTimes(1);
    expect(closeB).toHaveBeenCalledTimes(1);
  });

  it("rejects duplicate ids and searches after close", async () => {
    expect(() => createSources([
      fakeSource({ id: "same" }),
      fakeSource({ id: "same" }),
    ])).toThrow("Duplicate source id");

    const service = createSources([fakeSource()]);
    await service.close();
    await expect(service.search("fake", "one", signal)).rejects.toMatchObject({
      code: "source_unavailable",
    });
  });

  it("maps connector error codes to HTTP statuses", () => {
    expect(sourceErrorStatus("source_login_required")).toBe(409);
    expect(sourceErrorStatus("source_unavailable")).toBe(502);
    expect(sourceErrorStatus("source_verification_required")).toBe(503);
    expect(sourceErrorStatus("source_timeout")).toBe(504);
  });
});

it("reuses stored details by account and source, refreshes and clears on logout", async () => {
  const dir = await mkdtemp(join(tmpdir(), "navo-details-"));
  const read = vi.fn(async () => detail);
  const source = fakeSource({
    describe: async () => ({ id: "fake", name: "test", capabilities: ["detail"], status: "authorized", accountName: "A" }),
    detail: read, logout: async () => {},
  });
  const first = createSources([source], { cache: openDetailCache(dir) });
  await first.detail("fake", note.id, undefined, signal);
  await first.close();
  const cache = openDetailCache(dir);
  const second = createSources([source], { cache });
  try {
    const video = { ...detail, sourceId: "fake", id: "movie", type: "video" as const };
    cache.write("A", { sourceId: "fake", fetchedAt: new Date().toISOString(), entry: video });
    expect(cache.read("fake", "A", "movie")).toBeUndefined();
    expect(cache.read("fake", "B", note.id)).toBeUndefined();
    expect(cache.read("other", "A", note.id)).toBeUndefined();
    const legacy = { ...detail, sourceId: "fake", id: "legacy", nextCursor: "old",
      comments: Array.from({ length: 12 }, (_, i) => ({ content: String(i) })) };
    cache.write("A", { sourceId: "fake", fetchedAt: new Date().toISOString(), entry: legacy });
    const restored = cache.read("fake", "A", "legacy")?.entry;
    expect(restored?.comments).toHaveLength(10);
    expect(restored?.commentStatus).toBe("partial");
    expect(restored).not.toHaveProperty("nextCursor");
    expect((await second.detail("fake", note.id, undefined, signal)).entry.description).toBe("正文");
    expect(read).toHaveBeenCalledTimes(1);
    await second.detail("fake", note.id, undefined, signal, undefined, true);
    expect(read).toHaveBeenCalledTimes(2);
    await second.logout("fake");
    expect(cache.read("fake", "A", note.id)).toBeUndefined();
  } finally {
    await second.close();
    await rm(dir, { recursive: true, force: true });
  }
});

it("shares fetched bodies with readers until expiry, including unavailable comments", async () => {
  const dir = await mkdtemp(join(tmpdir(), "navo-shared-"));
  let accountName = "A";
  const read = vi.fn(async (id: string) => ({ ...detail, id, commentStatus: "unavailable" as const }));
  const service = createSources([fakeSource({
    describe: async () => ({ id: "fake", name: "test", capabilities: ["detail"], status: "authorized", accountName }),
    detail: read,
  })], { cache: openDetailCache(dir) });
  const open = (id: string) => service.detail("fake", id, undefined, signal);
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  try {
    await open("a");
    await open("b");
    expect((await open("a")).entry.description).toBe(detail.description);
    await open("b");
    expect(read).toHaveBeenCalledTimes(2);
    await open("c");
    await open("c");
    expect(read).toHaveBeenCalledTimes(3);
    clock.mockReturnValue(now + 300_001);
    await open("a");
    expect(read).toHaveBeenCalledTimes(4);
    accountName = "B";
    await open("a");
    expect(read).toHaveBeenCalledTimes(5);
  } finally {
    clock.mockRestore();
    await service.close();
    await rm(dir, { recursive: true, force: true });
  }
});

it("replays the body to a late subscriber and cancels only after the last reader leaves", async () => {
  const dir = await mkdtemp(join(tmpdir(), "navo-subscribe-"));
  const started = Promise.withResolvers<AbortSignal>();
  const read = vi.fn<Source["detail"]>(async (_, __, operation, preview) => {
    preview?.(detail);
    started.resolve(operation);
    await delay(10000, undefined, { signal: operation });
    return detail;
  });
  const service = createSources([fakeSource({
    describe: async () => ({ id: "fake", name: "test", capabilities: ["detail"], status: "authorized", accountName: "A" }),
    detail: read,
  })], { cache: openDetailCache(dir) });
  const first = new AbortController();
  const second = new AbortController();
  try {
    const fetch = service.detail("fake", note.id, undefined, first.signal);
    const operation = await started.promise;
    const body = Promise.withResolvers<string>();
    const user = service.detail("fake", note.id, undefined, second.signal, value => body.resolve(value.entry.id));
    expect(await body.promise).toBe(note.id);
    first.abort();
    await expect(fetch).rejects.toThrow();
    expect(operation.aborted).toBe(false);
    second.abort();
    await expect(user).rejects.toThrow();
    expect(operation.aborted).toBe(true);
    expect(read).toHaveBeenCalledTimes(1);
  } finally {
    await service.close();
    await rm(dir, { recursive: true, force: true });
  }
});
