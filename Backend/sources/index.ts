import { createReads } from "./reads.js";
import type { DetailCache } from "./cache.js";
import { Schedule } from "./schedule.js";
import { Access, type AccessEvent } from "./access.js";
import {
  SourceError,
  type CommentPage,
  type Source,
  type SourceDescriptor,
  type SourceDetail,
  type SourceEntry,
  type SourceErrorCode,
} from "./contract.js";
import { createXiaohongshuSource } from "./xiaohongshu/index.js";

export type Entry = SourceEntry & { readonly sourceId: string };
export type Detail = SourceDetail & { readonly sourceId: string };

export interface SearchResult {
  readonly sourceId: string;
  readonly keyword: string;
  readonly fetchedAt: string;
  readonly entries: readonly Entry[];
}

export interface FeedResult {
  readonly sourceId: string;
  readonly fetchedAt: string;
  readonly entries: readonly Entry[];
}

export interface DetailResult {
  readonly sourceId: string;
  readonly fetchedAt: string;
  readonly entry: Detail;
}

export interface Sources {
  has(sourceId: string): boolean;
  list(): Promise<readonly SourceDescriptor[]>;
  feed(sourceId: string, signal: AbortSignal): Promise<FeedResult>;
  searchAll(keyword: string, signal: AbortSignal): Promise<Entry[]>;
  search(sourceId: string, keyword: string, signal: AbortSignal): Promise<SearchResult>;
  detail(
    sourceId: string,
    id: string,
    token: string | undefined,
    signal: AbortSignal,
    preview?: (result: DetailResult) => void,
    refresh?: boolean,
  ): Promise<DetailResult>;
  comments(sourceId: string, id: string, cursor: string, signal: AbortSignal): Promise<CommentPage>;
  login(sourceId: string, signal: AbortSignal): Promise<SourceDescriptor>;
  logout(sourceId: string): Promise<void>;
  close(): Promise<void>;
}

export interface SourcesOptions {
  readonly jitterMs?: number;
  readonly report?: (event: AccessEvent) => void;
  readonly intervalMs?: number;
  readonly detailIntervalMs?: number;
  readonly cache?: DetailCache;
  readonly timeoutMs?: number;
}

interface Queue {
  running: boolean;
  readonly waiters: Waiter[];
}

interface Waiter {
  resolve(release: () => boolean): void;
  reject(reason: unknown): void;
  readonly signal: AbortSignal;
  readonly onAbort: () => void;
}

export function createSources(
  connectors: readonly Source[] = [createXiaohongshuSource()],
  options: SourcesOptions = {},
): Sources {
  const registry = new Map<string, Source>();
  for (const source of connectors) {
    if (registry.has(source.id)) throw new Error(`Duplicate source id: ${source.id}`);
    registry.set(source.id, source);
  }

  const subscribe = createReads<DetailResult>();
  const feeds = createReads<FeedResult>();
  const searches = createReads<SearchResult>();
  const generations = new Map<string, number>();
  function key(sourceId: string, value?: string) {
    return JSON.stringify([sourceId, generations.get(sourceId) ?? 0, value]);
  }
  function report(event: AccessEvent) {
    try { options.report?.({ ...event, callId: Access.callId() }); }
    catch { console.warn("[sources] reporting failed"); }
  }
  const timeoutMs = options.timeoutMs ?? 20_000;
  const schedule = new Schedule(options);
  const queues = new Map<string, Queue>();
  const shutdown = new AbortController();
  let closed = false;

  async function run<T>(
    sourceId: string,
    requestSignal: AbortSignal,
    label: string,
    work: (source: Source, signal: AbortSignal) => Promise<T>,
    operationTimeoutMs = timeoutMs,
  ): Promise<T> {
    const source = registry.get(sourceId);
    if (!source) throw new Error(`Unknown source: ${sourceId}`);
    if (closed) throw new SourceError("source_unavailable");

    const operationSignal = AbortSignal.any([requestSignal, shutdown.signal]);
    const startedAt = Date.now();
    const release = await acquire(queues, sourceId, operationSignal);
    const reading = ["search", "detail", "feed", "comments"].includes(label);
    const stats = new Access();
    let outcome: AccessEvent["outcome"] = "ok";
    let started: number | undefined;
    try {
      operationSignal.throwIfAborted();
      if (reading) {
        await schedule.wait(sourceId, label, operationSignal);
        operationSignal.throwIfAborted();
        started = Date.now();
      }
      const timeout = AbortSignal.timeout(operationTimeoutMs);
      const signal = AbortSignal.any([operationSignal, timeout]);
      let value: T;

      try {
        value = await stats.run(() => work(source, signal));
      } catch (error) {
        if (error instanceof SourceError && error.code === "source_verification_required") throw error;
        if (timeout.aborted || (error instanceof Error && error.name === "TimeoutError")) throw new SourceError("source_timeout");
        if (operationSignal.aborted) throw operationSignal.reason;
        if (error instanceof SourceError) throw error;
        console.error(`[sources] ${sourceId} ${label} failed`, error instanceof Error ? error.name : typeof error);
        throw new SourceError("source_unavailable", { cause: error });
      }

      if (timeout.aborted) throw new SourceError("source_timeout");
      operationSignal.throwIfAborted();
      return value;
    } catch (error) {
      outcome = error instanceof SourceError ? error.code : "cancelled";
      throw error;
    } finally {
      stats.stop();
      if (started !== undefined) {
        schedule.finish(sourceId, label, outcome, stats.retryAt);
        report({ sourceId, label, outcome, waitMs: started - startedAt, durationMs: Date.now() - started, ...stats.counts });
      } else if (reading) report({ sourceId, label, outcome, waitMs: Date.now() - startedAt });
      if (release() && !closed) source.onIdle?.();
    }
  }

  return {
    has: (sourceId) => registry.has(sourceId),

    async list() {
      return Promise.all([...registry.values()].map((source) => source.describe()));
    },

    async feed(sourceId, requestSignal) {
      return feeds(key(sourceId), requestSignal, undefined, request =>
        run(sourceId, request, "feed", async (source, signal) => ({
          sourceId,
          fetchedAt: new Date().toISOString(),
          entries: (await source.feed(signal)).map((entry) => ({ ...entry, sourceId })),
        })), () => report({ sourceId, label: "feed", outcome: "joined" }));
    },

    async searchAll(keyword, signal) {
      signal.throwIfAborted();
      const available = (await this.list()).filter(item =>
        item.status === "authorized" && item.capabilities.includes("search"));
      if (!available.length) throw new SourceError("source_login_required");
      const results = await Promise.all(available.map(item => this.search(item.id, keyword, signal)));
      return results.flatMap(result => result.entries);
    },

    async search(sourceId, keyword, requestSignal) {
      return searches(key(sourceId, keyword), requestSignal, undefined, request =>
        run(sourceId, request, "search", async (source, signal) => ({
          sourceId,
          keyword,
          fetchedAt: new Date().toISOString(),
          entries: (await source.search(keyword, signal)).map((entry) => ({ ...entry, sourceId })),
        })), () => report({ sourceId, label: "search", outcome: "joined" }));
    },

    async detail(sourceId, id, token, requestSignal, preview, refresh) {
      requestSignal.throwIfAborted();
      const cache = options.cache;
      const descriptor = cache && !closed ? await registry.get(sourceId)?.describe() : undefined;
      const account = descriptor?.status === "authorized" ? descriptor.accountName : undefined;
      requestSignal.throwIfAborted();
      if (descriptor && descriptor.status !== "authorized") throw new SourceError("source_login_required");
      if (account && cache && !refresh) {
        try {
          const hit = cache.read(sourceId, account, id);
          if (hit) {
            report({ sourceId, label: "detail", outcome: "cache" });
            return hit;
          }
        } catch { console.warn("[sources] detail cache read failed"); }
      }
      const load = (request: AbortSignal, publish?: (value: DetailResult) => void) =>
        run(sourceId, request, "detail", async (source, signal) => {
          if (account) {
            const current = await source.describe();
            if (current.status !== "authorized" || current.accountName !== account) {
              throw new SourceError("source_login_required");
            }
          }
          const fetchedAt = new Date().toISOString();
          const entry = await source.detail(id, token, signal, publish && (partial => {
            if (!signal.aborted && partial.id === id) publish({ sourceId, fetchedAt, entry: { ...partial, sourceId } });
          }));
          signal.throwIfAborted();
          if (entry.id !== id) throw new SourceError("source_unavailable");
          const result = { sourceId, fetchedAt, entry: { ...entry, sourceId } };
          if (account && cache) {
            try { cache.write(account, result); }
            catch { console.warn("[sources] detail cache write failed"); }
          }
          return result;
        });
      if (!account && options.cache) return load(requestSignal, preview);
      return subscribe(key(sourceId, JSON.stringify([account, id])), requestSignal, preview, load,
        () => report({ sourceId, label: "detail", outcome: "joined" }));
    },

    async comments(sourceId, id, cursor, requestSignal) {
      return run(sourceId, requestSignal, "comments", async (source, signal) => {
        if (!source.comments) throw new SourceError("source_unavailable");
        const page = await source.comments(id, cursor, signal);
        signal.throwIfAborted();
        if (options.cache) {
          try {
            const descriptor = await source.describe();
            const account = descriptor.status === "authorized" && descriptor.accountName;
            const hit = account && options.cache.read(sourceId, account, id);
            if (account && hit && hit.entry.nextCursor === cursor) {
              const comments = [...(hit.entry.comments ?? []), ...page.comments];
              options.cache.write(account, { ...hit, entry: {
                ...hit.entry, comments, nextCursor: page.nextCursor,
                commentStatus: page.nextCursor ? "partial" : "ready",
              } });
            }
          } catch { console.warn("[sources] comment cache update failed"); }
        }
        return page;
      });
    },

    async login(sourceId, signal) {
      generations.set(sourceId, (generations.get(sourceId) ?? 0) + 1);
      return run(sourceId, signal, "login", async (source, loginSignal) => {
        if (!source.login) throw new SourceError("source_unavailable");
        await source.login(loginSignal);
        return source.describe();
      }, 330_000);
    },

    async logout(sourceId) {
      generations.set(sourceId, (generations.get(sourceId) ?? 0) + 1);
      await run(sourceId, shutdown.signal, "logout", async (source) => {
        if (!source.logout) throw new SourceError("source_unavailable");
        await source.logout();
        schedule.disconnect(sourceId);
        options.cache?.clear(sourceId);
      });
    },

    async close() {
      if (closed) return;
      closed = true;
      options.cache?.close();
      shutdown.abort(new SourceError("source_unavailable"));
      const results = await Promise.allSettled(
        connectors.map((source) => source.close?.()),
      );
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("[sources] close failed", result.reason);
        }
      }
    },
  };
}

export function sourceErrorStatus(code: SourceErrorCode): 409 | 502 | 503 | 504 {
  switch (code) {
    case "source_login_required":
      return 409;
    case "source_verification_required":
      return 503;
    case "source_timeout":
      return 504;
    case "source_unavailable":
      return 502;
  }
}

async function acquire(
  queues: Map<string, Queue>,
  sourceId: string,
  signal: AbortSignal,
): Promise<() => boolean> {
  if (signal.aborted) throw signal.reason;

  const queue = queues.get(sourceId) ?? { running: false, waiters: [] };
  queues.set(sourceId, queue);

  if (!queue.running) {
    queue.running = true;
    return () => release(queues, sourceId, queue);
  }

  return new Promise((resolve, reject) => {
    const waiter: Waiter = {
      resolve: (release) => resolve(release),
      reject,
      signal,
      onAbort: () => {
        const index = queue.waiters.indexOf(waiter);
        if (index >= 0) queue.waiters.splice(index, 1);
        reject(signal.reason);
      },
    };
    signal.addEventListener("abort", waiter.onAbort, { once: true });
    queue.waiters.push(waiter);
  });
}

function release(queues: Map<string, Queue>, sourceId: string, queue: Queue): boolean {
  const next = queue.waiters.shift();
  if (next) {
    next.signal.removeEventListener("abort", next.onAbort);
    next.resolve(() => release(queues, sourceId, queue));
    return false;
  }
  queue.running = false;
  queues.delete(sourceId);
  return true;
}
