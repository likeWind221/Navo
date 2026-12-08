import { createHash, randomUUID } from "node:crypto";
import { EventEmitter, once } from "node:events";
import type { Context } from "../lifecycle.js";
import { isActiveRun, RUN_OUTPUT_MAX_CHARS } from "../../shared/http/run.js";
import type { NodeRunSnapshot, NodeRunTurnSnapshot, RunEvent, RunStatus } from "../../shared/http/run.js";
import type { TurnEvent } from "../Agent/types.js";
import { createNodeId, createProjectId } from "../brand/index.js";
import type { NodeSessionTurnResult } from "../node/session.js";

const MAX_REPLAY = 256;

type WithoutSequence<T> = T extends { readonly sequence: number } ? Omit<T, "sequence"> : never;
type Update = WithoutSequence<RunEvent>;

interface LiveRun {
  snapshot: NodeRunSnapshot;
  readonly requestId: string;
  readonly text: string;
  readonly controller: AbortController;
  readonly changed: EventEmitter;
  readonly events: RunEvent[];
  settled: Promise<void>;
}

export class NodeRuns {
  private readonly live = new Map<string, LiveRun>();
  private readonly recent = new Map<string, LiveRun>();
  private readonly storage;

  constructor(private readonly ctx: Context) {
    this.storage = ctx.storage.nodeRuns;
    this.storage.interrupt();
  }

  latest(projectId: string, nodeId: string): string | null {
    return this.storage.latest(projectId, nodeId)?.snapshot.runId ?? null;
  }

  get(runId: string): NodeRunSnapshot | undefined {
    return this.live.get(runId)?.snapshot ?? this.recent.get(runId)?.snapshot ?? this.storage.get(runId)?.snapshot;
  }

  getTurn(runId: string): NodeRunTurnSnapshot | undefined {
    const active = this.live.get(runId) ?? this.recent.get(runId);
    if (active !== undefined) return { ...active.snapshot, requestId: active.requestId, text: active.text };
    const stored = this.storage.get(runId);
    return stored === undefined ? undefined : { ...stored.snapshot, requestId: stored.requestId };
  }

  submit(principal: string, projectId: string, nodeId: string, requestId: string, text: string) {
    const hash = createHash("sha256").update(text).digest("hex");
    const previous = this.storage.request(principal, projectId, nodeId, requestId);
    if (previous !== undefined) {
      return previous.inputHash === hash ? { runId: previous.snapshot.runId } : { conflict: true } as const;
    }

    const project = createProjectId(projectId);
    const node = createNodeId(nodeId);
    const existing = this.ctx.nodes.get(node);
    if (existing === undefined || existing.node.projectId !== project) return { missing: true } as const;
    if (!this.ctx.projectRuntime.nodeActions(project, node).run) return { busy: true } as const;

    const runId = randomUUID();
    const controller = new AbortController();
    const changed = new EventEmitter().setMaxListeners(0);
    const snapshot = { runId, projectId, nodeId, sequence: 1, status: "running", output: "", failure: null } as const;
    const run: LiveRun = { snapshot, requestId, text, controller, changed,
      events: [{ sequence: 1, type: "status", status: "running" }], settled: Promise.resolve() };
    this.storage.insert({ principal, requestId, inputHash: hash, snapshot });
    this.live.set(runId, run);
    const textBlocks = new Set<string>();
    const input = { projectId: project, nodeId: node, requestId, text, signal: controller.signal,
      onEvent: (event: TurnEvent) => this.observeTurn(run, textBlocks, event) };
    let execution: Promise<NodeSessionTurnResult>;
    try {
      execution = existing.sessionId === undefined
        ? this.ctx.projectRuntime.startNode(input) : this.ctx.projectRuntime.continueNode(input);
    } catch (error) {
      execution = Promise.reject(error);
    }
    run.settled = execution.then(
      ({ turn }) => this.finish(run, turn.status === "blocked" ? "failed" : turn.status),
      () => this.finish(run, controller.signal.aborted ? "cancelled" : "failed"),
    ).catch((error: unknown) => {
      console.error("[node-runs] Could not persist terminal status", error);
    }).finally(() => {
      this.live.delete(runId);
      this.recent.set(runId, run);
      if (this.recent.size > 32) this.recent.delete(this.recent.keys().next().value!);
      run.changed.emit("change");
    });
    return { runId };
  }

  cancel(runId: string): NodeRunSnapshot | undefined {
    const run = this.live.get(runId);
    if (run?.snapshot.status === "running") {
      this.publish(run, { type: "status", status: "cancelling" });
      run.controller.abort();
    }
    return this.get(runId);
  }

  canReplay(runId: string, after: number): boolean {
    const snapshot = this.get(runId);
    if (snapshot === undefined || after > snapshot.sequence) return false;
    const earliest = (this.live.get(runId) ?? this.recent.get(runId))?.events[0]?.sequence;
    return earliest === undefined ? after === snapshot.sequence : after >= earliest - 1;
  }

  async *follow(runId: string, after: number, signal: AbortSignal): AsyncGenerator<RunEvent | "resync" | "heartbeat"> {
    const run = this.live.get(runId) ?? this.recent.get(runId);
    if (run === undefined) return;
    while (!signal.aborted) {
      const earliest = run.events[0]!.sequence;
      if (after < earliest - 1) {
        yield "resync";
        return;
      }
      const event = run.events[after - earliest + 1];
      if (event !== undefined) {
        yield event;
        after = event.sequence;
        continue;
      }
      if (!isActiveRun(run.snapshot.status) || !this.live.has(runId)) return;
      const heartbeat = AbortSignal.timeout(15_000);
      try {
        await once(run.changed, "change", { signal: AbortSignal.any([signal, heartbeat]) });
      } catch {
        if (!signal.aborted) yield "heartbeat";
      }
    }
  }

  async close(): Promise<void> {
    const runs = [...this.live.values()];
    for (const run of runs) run.controller.abort();
    await Promise.all(runs.map(run => run.settled));
  }

  private observeTurn(run: LiveRun, textBlocks: Set<string>, event: TurnEvent): void {
    if ("commandId" in event) return;
    this.publish(run, { type: "turn", event });
    if (!("contentIndex" in event)) return;
    const key = `${event.messageId}:${event.contentIndex}`;
    if (event.type === "content-started" && event.kind === "text") textBlocks.add(key);
    if (event.type === "content-completed") textBlocks.delete(key);
    if (event.type === "content-delta" && textBlocks.has(key)) {
      this.publish(run, { type: "text", text: event.delta });
    }
  }

  private finish(run: LiveRun, status: RunStatus): void {
    this.publish(run, { type: "status", status });
    this.storage.update(run.snapshot);
  }

  private publish(run: LiveRun, update: Update): void {
    const sequence = run.snapshot.sequence + 1;
    if (update.type === "text") {
      run.snapshot = { ...run.snapshot, sequence, output: (run.snapshot.output + update.text).slice(-RUN_OUTPUT_MAX_CHARS) };
    } else if (update.type === "status") {
      run.snapshot = { ...run.snapshot, sequence, status: update.status,
        failure: update.status === "failed" ? "Node execution failed." : null };
    } else {
      run.snapshot = { ...run.snapshot, sequence };
    }
    run.events.push({ ...update, sequence });
    if (run.events.length > MAX_REPLAY) run.events.shift();
    run.changed.emit("change");
  }
}
