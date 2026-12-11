import {
  SourceError,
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
  search(sourceId: string, keyword: string, signal: AbortSignal): Promise<SearchResult>;
  detail(
    sourceId: string,
    id: string,
    token: string | undefined,
    signal: AbortSignal,
  ): Promise<DetailResult>;
  login(sourceId: string, signal: AbortSignal): Promise<SourceDescriptor>;
  logout(sourceId: string): Promise<void>;
  close(): Promise<void>;
}

export interface SourcesOptions {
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

  const timeoutMs = options.timeoutMs ?? 20_000;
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
    const release = await acquire(queues, sourceId, operationSignal);
    try {
      operationSignal.throwIfAborted();
      const timeout = AbortSignal.timeout(operationTimeoutMs);
      const signal = AbortSignal.any([operationSignal, timeout]);
      let value: T;

      try {
        value = await work(source, signal);
      } catch (error) {
        if (timeout.aborted) throw new SourceError("source_timeout");
        if (operationSignal.aborted) throw operationSignal.reason;
        if (error instanceof SourceError) throw error;
        console.error(`[sources] ${sourceId} ${label} failed`, error instanceof Error ? error.name : typeof error);
        throw new SourceError("source_unavailable", { cause: error });
      }

      if (timeout.aborted) throw new SourceError("source_timeout");
      operationSignal.throwIfAborted();
      return value;
    } finally {
      if (release() && !closed) source.onIdle?.();
    }
  }

  return {
    has: (sourceId) => registry.has(sourceId),

    async list() {
      return Promise.all([...registry.values()].map((source) => source.describe()));
    },

    async feed(sourceId, requestSignal) {
      return run(sourceId, requestSignal, "feed", async (source, signal) => ({
        sourceId,
        fetchedAt: new Date().toISOString(),
        entries: (await source.feed(signal)).map((entry) => ({ ...entry, sourceId })),
      }));
    },

    async search(sourceId, keyword, requestSignal) {
      return run(sourceId, requestSignal, "search", async (source, signal) => ({
        sourceId,
        keyword,
        fetchedAt: new Date().toISOString(),
        entries: (await source.search(keyword, signal)).map((entry) => ({ ...entry, sourceId })),
      }));
    },

    async detail(sourceId, id, token, requestSignal) {
      return run(sourceId, requestSignal, "detail", async (source, signal) => ({
        sourceId,
        fetchedAt: new Date().toISOString(),
        entry: { ...await source.detail(id, token, signal), sourceId },
      }));
    },

    async login(sourceId, signal) {
      return run(sourceId, signal, "login", async (source, loginSignal) => {
        if (!source.login) throw new SourceError("source_unavailable");
        await source.login(loginSignal);
        return source.describe();
      }, 330_000);
    },

    async logout(sourceId) {
      await run(sourceId, shutdown.signal, "logout", async (source) => {
        if (!source.logout) throw new SourceError("source_unavailable");
        await source.logout();
      });
    },

    async close() {
      if (closed) return;
      closed = true;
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
