import type { Context } from "../../../lifecycle.js";

import type { AgentTurnV2Event } from "../../../../shared/http/content.js";
import type { ProjectTurnInput, ProjectTurnTarget } from "../../../../shared/http/project.js";
import type { TurnEvent } from "../../../Agent/types.js";
import { createNodeId, createProjectId } from "../../../brand/index.js";
import { StreamEventQueue } from "../queue.js";
import { toProjectFailure } from "./failure.js";

type InteractiveTurn = Omit<ProjectTurnInput, "target"> & {
  readonly target: Exclude<ProjectTurnTarget, { readonly kind: "node" }>;
};

export async function* streamProjectTurn(ctx: Context, input: InteractiveTurn, signal: AbortSignal): AsyncGenerator<AgentTurnV2Event> {
  if (signal.aborted) return;
  const events = new StreamEventQueue<AgentTurnV2Event>();
  const controller = new AbortController();
  const projectId = createProjectId(input.projectId);
  const turn = {
    projectId,
    text: input.text,
    requestId: input.requestId,
    signal: AbortSignal.any([signal, controller.signal]),
    onEvent(event: TurnEvent) {
      if ("commandId" in event) return false;
      events.push(event);
      return true;
    },
  };
  let execution: Promise<unknown>;
  try {
    execution = input.target.kind === "main"
      ? ctx.projectRuntime.startMain(turn)
      : ctx.projectRuntime.startReview({ ...turn, nodeId: createNodeId(input.target.nodeId) });
  } catch (error: unknown) {
    throw toProjectFailure(error);
  }
  const settled = execution.then(
    () => events.end(),
    error => events.fail(toProjectFailure(error)),
  );
  try {
    yield* events;
  } finally {
    controller.abort();
    await settled;
  }
}
