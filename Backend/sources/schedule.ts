import { setTimeout as delay } from "node:timers/promises";
import { SourceError } from "./contract.js";
import type { SourcesOptions } from "./index.js";
import type { AccessEvent } from "./access.js";

interface State {
  label: string;
  finished: number;
  failures: number;
  blocked: boolean;
  retryAt: number;
  jitter: number;
}

export class Schedule {
  private readonly states = new Map<string, State>();

  constructor(private readonly options: SourcesOptions) {}

  async wait(id: string, label: string, signal: AbortSignal) {
    const ms = this.remaining(id, label);
    if (ms > 0) await delay(ms, undefined, { signal });
  }

  remaining(id: string, label: string) {
    const state = this.states.get(id);
    if (!state) return 0;
    if (state.blocked) throw new SourceError("source_verification_required");
    const now = Date.now();
    if (state.retryAt > now) throw new SourceError("source_unavailable");
    const base = this.options.intervalMs ?? 0;
    const interval = label === "detail" && state.label === "detail"
      ? this.options.detailIntervalMs ?? base : base;
    return Math.max(0, state.finished + interval * 2 ** state.failures + state.jitter - now);
  }

  finish(id: string, label: string, outcome: AccessEvent["outcome"], retryAt: number) {
    const previous = this.states.get(id)?.failures ?? 0;
    const failed = outcome === "source_timeout" || outcome === "source_unavailable";
    const failures = failed ? Math.min(previous + 1, 3) : outcome === "cancelled" ? previous : 0;
    const finished = Date.now();
    this.states.set(id, {
      label, finished, failures,
      blocked: outcome === "source_verification_required",
      retryAt: Math.max(retryAt, failed && failures === 3 ? finished + 60_000 : 0),
      jitter: Math.floor(Math.random() * (Math.max(0, this.options.jitterMs ?? 0) + 1)),
    });
  }

  disconnect(id: string) {
    const state = this.states.get(id);
    if (state) state.blocked = false;
  }
}
