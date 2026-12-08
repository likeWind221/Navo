import type { Context } from "../../../lifecycle.js";
import type { AutoRunFollowEventV1 } from "../../../../shared/http/project/autorun.js";
import type { AgentTurnV2Event } from "../../../../shared/http/content.js";
import type { AutoRunSnapshotV1, ProjectRefInput } from "../../../../shared/http/project.js";
import type { TurnEvent } from "../../../Agent/types.js";
import { createProjectId, type ProjectId } from "../../../brand/index.js";
import type { AutoRunSnapshot } from "../../../project/autorun.js";
import type { AutoRunObservationEvent } from "../../../project/autorun/observation.js";
import { StreamEventQueue } from "../queue.js";
import { projectFailure, toProjectFailure } from "./failure.js";
import { requireProject } from "./view.js";

export function createProjectAutoRunFollowHandler(ctx: Context) {
  return async function* (input: ProjectRefInput, signal: AbortSignal): AsyncGenerator<AutoRunFollowEventV1> {
    if (signal.aborted) return;
    const projectId = requireProject(ctx, input.projectId).id;
    const frames = new StreamEventQueue<AutoRunFollowEventV1>();
    const dispose = ctx.autoRun.observe(projectId, event => {
      if (event.type === "closed") {
        frames.end();
        return;
      }
      if (event.type === "turn-event") {
        if (!isPublicTurnEvent(event.event)) return;
        frames.push(toFollowEvent({ ...event, event: event.event }));
      } else {
        frames.push(toFollowEvent(event));
      }
    });
    const stop = (): void => {
      dispose();
      frames.end();
    };
    signal.addEventListener("abort", stop, { once: true });
    try {
      for await (const frame of frames) yield frame;
    } catch (error: unknown) {
      throw toProjectFailure(error);
    } finally {
      signal.removeEventListener("abort", stop);
      dispose();
    }
  };
}

export function startAutoRun(ctx: Context, input: ProjectRefInput): AutoRunSnapshotV1 {
  const projectId = createProjectId(input.projectId);
  void ctx.autoRun.start(projectId);
  return requireAutoRun(ctx, projectId);
}

export function pauseAutoRun(ctx: Context, input: ProjectRefInput): AutoRunSnapshotV1 {
  return describe(ctx.autoRun.pause(createProjectId(input.projectId)));
}

export function resumeAutoRun(ctx: Context, input: ProjectRefInput): AutoRunSnapshotV1 {
  const projectId = createProjectId(input.projectId);
  void ctx.autoRun.resume(projectId);
  return requireAutoRun(ctx, projectId);
}

export function getAutoRun(ctx: Context, input: ProjectRefInput): AutoRunSnapshotV1 | null {
  const snapshot = ctx.autoRun.get(createProjectId(input.projectId));
  return snapshot === undefined ? null : describe(snapshot);
}

function requireAutoRun(ctx: Context, projectId: ProjectId): AutoRunSnapshotV1 {
  const snapshot = ctx.autoRun.get(projectId);
  if (snapshot === undefined) throw projectFailure("internal", "AutoRun initial snapshot was unavailable.");
  return describe(snapshot);
}

function isPublicTurnEvent(event: TurnEvent): event is AgentTurnV2Event {
  return !("commandId" in event);
}

function toFollowEvent(event: AutoRunObservationEvent): AutoRunFollowEventV1 {
  if (event.type === "snapshot") return { type: "snapshot", snapshot: event.snapshot === null ? null : describe(event.snapshot) };
  if (event.type === "run-started") return { type: "run-started", snapshot: describe(event.snapshot) };
  if (event.type === "target-started") return { type: "target-started", runId: event.runId, target: { ...event.target } };
  if (event.type === "turn-baseline") return { type: "turn-baseline", runId: event.turn.runId, target: { ...event.turn.target },
    sessionId: event.turn.sessionId, turnId: event.turn.turnId };
  if (event.type === "pause-requested") return { type: "pause-requested", runId: event.runId };
  if (event.type === "turn-event") return { type: "turn-event", runId: event.runId, target: { ...event.target }, event: event.event as AgentTurnV2Event };
  throw new Error("AutoRun observer closed without an end frame.");
}

function describe(snapshot: AutoRunSnapshot): AutoRunSnapshotV1 {
  return {
    runId: snapshot.runId,
    projectId: snapshot.projectId,
    status: snapshot.status,
    nodeTurns: snapshot.nodeTurns,
    mainTurns: snapshot.mainTurns,
    currentTarget: snapshot.currentTarget === null ? null : { ...snapshot.currentTarget },
    reason: snapshot.reason,
  };
}
