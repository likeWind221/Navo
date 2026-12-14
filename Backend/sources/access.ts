import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Page, Request, Response } from "playwright";
import type { SourceErrorCode } from "./contract.js";

export interface AccessEvent {
  callId?: string;
  sourceId: string;
  label: string;
  outcome: SourceErrorCode | "cancelled" | "ok" | "cache" | "joined";
  durationMs?: number;
  waitMs?: number;
  requests?: number;
  documents?: number;
  api?: number;
  media?: number;
  skipped?: number;
  limited?: number;
}

const calls = new AsyncLocalStorage<string>();

export function withSourceCall<T>(work: () => Promise<T>) {
  return calls.run(randomUUID(), work);
}

const active = new AsyncLocalStorage<Access>();

export class Access {
  readonly counts = { requests: 0, documents: 0, api: 0, media: 0, skipped: 0, limited: 0 };
  retryAt = 0;
  private page?: Page;

  run<T>(work: () => Promise<T>) {
    return active.run(this, work);
  }

  static callId() {
    return calls.getStore();
  }

  static watch(page: Page) {
    const current = active.getStore();
    if (!current) return;
    current.stop();
    current.page = page;
    page.on("request", current.request);
    page.on("response", current.response);
    return current;
  }

  stop() {
    this.page?.off("request", this.request);
    this.page?.off("response", this.response);
    this.page = undefined;
  }

  private request = (request: Request) => {
    const type = request.resourceType();
    this.counts.requests++;
    if (type === "document") this.counts.documents++;
    if (type === "fetch" || type === "xhr") this.counts.api++;
    if (type === "image" || type === "media") this.counts.media++;
  };

  private response = (response: Response) => {
    if (response.status() !== 429) return;
    this.counts.limited++;
    const raw = response.headers()["retry-after"]?.trim() ?? "";
    const now = Date.now();
    const until = /^\d+$/.test(raw) ? now + Number(raw) * 1000 : Date.parse(raw);
    this.retryAt = Math.max(this.retryAt, Number.isFinite(until) && until > now ? until : now + 60_000);
  };
}
