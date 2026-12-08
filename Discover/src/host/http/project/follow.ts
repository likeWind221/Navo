import type { Context } from "../../../lifecycle.js";

import type { ProjectFollowV1, ProjectRefInput } from "../../../../shared/http/project.js";
import type { ProjectId } from "../../../brand/index.js";
import { StreamEventQueue } from "../queue.js";
import { toProjectFailure } from "./failure.js";
import { getProject, requireProject } from "./view.js";

export function createProjectFollowHandler(ctx: Context) {
  return async function* projectFollow(input: ProjectRefInput, signal: AbortSignal): AsyncGenerator<ProjectFollowV1> {
    if (signal.aborted) return;
    const projectId = requireProject(ctx, input.projectId).id;
    const frames = new StreamEventQueue<ProjectFollowV1>();
    let last: string | undefined;
    let pending = false;
    let chain = Promise.resolve();

    const publish = async (): Promise<void> => {
      pending = false;
      try {
        const frame = await snapshot(ctx, projectId);
        const encoded = JSON.stringify(frame);
        if (encoded === last) return;
        last = encoded;
        frames.push(frame);
      } catch (error: unknown) {
        frames.fail(toProjectFailure(error));
      }
    };
    const schedule = (changed: ProjectId | undefined): void => {
      if (changed !== projectId || pending) return;
      pending = true;
      chain = chain.then(publish);
    };
    const disposers = [
      ctx.on("project/changed", schedule),
      ctx.on("node/event", event => schedule(ctx.nodes.get(event.nodeId)?.node.projectId)),
    ];
    const stop = (): void => frames.end();
    signal.addEventListener("abort", stop, { once: true });
    chain = chain.then(publish);
    try {
      for await (const frame of frames) yield frame;
    } finally {
      signal.removeEventListener("abort", stop);
      for (const dispose of disposers) dispose();
      await chain;
    }
  };
}

async function snapshot(ctx: Context, projectId: ProjectId): Promise<ProjectFollowV1> {
  return {
    detail: await getProject(ctx, projectId),
    mailboxSequence: ctx.mailbox.getHistory(projectId).length,
    resourceRevision: ctx.resources.getEvents(projectId).length,
  };
}
