import type { Context } from "../../../lifecycle.js";

import type {
  NodeReviewInput,
  NodeV1,
  ProjectCreateInput,
  ProjectMailboxInput,
  ProjectMailboxV1,
  ProjectResourcesV1,
  ProjectSummaryV1,
} from "../../../../shared/http/project.js";
import { createNodeId, createProjectId } from "../../../brand/index.js";
import {
  describeNode,
  describeResource,
  participant,
  requireProject,
  summarize,
} from "./view.js";

export const MAILBOX_PAGE_BODY_BUDGET = 524_288;

export async function createProject(ctx: Context, input: ProjectCreateInput): Promise<ProjectSummaryV1> {
  const workspace = await ctx.projectWorkspaces.prepare(input.workspaceRoot);
  const project = ctx.storage.atomic(() => {
    const created = ctx.projects.create({ name: input.name, goal: input.goal });
    ctx.projectWorkspaces.bind(created.id, workspace);
    return created;
  });
  return summarize(ctx, project);
}

export function readMailbox(ctx: Context, input: ProjectMailboxInput): ProjectMailboxV1 {
  const project = requireProject(ctx, input.projectId);
  const after = input.afterSequence ?? 0;
  const pending = ctx.mailbox.getHistory(project.id).filter(message => message.sequence > after);
  const page = [];
  let budget = MAILBOX_PAGE_BODY_BUDGET;
  for (const message of pending) {
    if (page.length === input.limit || (page.length > 0 && message.body.length > budget)) break;
    budget -= message.body.length;
    page.push({
      messageId: message.id,
      sequence: message.sequence,
      timestamp: message.timestamp,
      sender: participant(message.sender),
      recipient: participant(message.recipient),
      body: message.body,
    });
  }
  return {
    messages: page,
    nextSequence: page.length < pending.length ? page.at(-1)!.sequence : null,
  };
}

export function listResources(ctx: Context, projectId: string): ProjectResourcesV1 {
  const project = requireProject(ctx, projectId);
  return { resources: ctx.resources.listByProject(project.id).map(describeResource) };
}

export function reviewNode(ctx: Context, input: NodeReviewInput): NodeV1 {
  const projectId = createProjectId(input.projectId);
  const nodeId = createNodeId(input.nodeId);
  const confirmation = { confirmedBy: "human", reason: input.reason, reviewedRevision: input.reviewedRevision };
  const node = input.action === "complete"
    ? ctx.projectRuntime.confirmCompletion(projectId, nodeId, confirmation)
    : input.action === "skip"
      ? ctx.projectRuntime.skipNode(projectId, nodeId, confirmation)
      : ctx.projectRuntime.requestRework(projectId, nodeId,
        { requestedBy: "human", feedback: input.reason, reviewedRevision: input.reviewedRevision });
  return describeNode(ctx, projectId, node);
}
