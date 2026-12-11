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
    detail: async () => detail,
    ...overrides,
  };
}

describe("sources", () => {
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
