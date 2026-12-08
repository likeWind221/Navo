import type { Context } from "../lifecycle.js";

import type { NodeId, ProjectId } from "../brand/index.js";
import { WorkspaceError } from "../workspace/errors.js";
import type { ProjectWorkspace } from "../workspace/model.js";
import { ResourceError } from "./errors.js";
import type {
  ProjectResource,
  ResourceAccess,
  ResourceMetadataPatch,
  ResourcePrincipal,
} from "./model.js";
import { validateResourceEntryRef } from "./lifecycle/path.js";

export type ResourceHistoryContext = {
  readonly projects: Pick<Context["projects"], "get">;
  readonly nodes: Pick<Context["nodes"], "get">;
};
type ResourceNodeContext = Pick<ResourceHistoryContext, "nodes">;
type ResourceProjectContext = Pick<ResourceHistoryContext, "projects">;

export function validateResourceMetadata(input: {
  readonly name: unknown;
  readonly description: unknown;
  readonly type: unknown;
  readonly entryRef: unknown;
}): {
  readonly name: string;
  readonly description: string;
  readonly type: string;
  readonly entryRef: string;
} {
  return Object.freeze({
    name: requireResourceText(input.name, "name"),
    description: requireResourceText(input.description, "description", true),
    type: requireResourceText(input.type, "type"),
    entryRef: validateResourceEntryRef(input.entryRef),
  });
}

export function validateResourcePatch(
  input: ResourceMetadataPatch,
  code: "invalid-resource" | "invalid-history" = "invalid-resource",
): ResourceMetadataPatch {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new ResourceError(code, "Resource metadata patch is invalid.");
  }
  const keys = Object.keys(input);
  if (
    keys.length === 0
    || keys.some(key => !["name", "description", "type"].includes(key))
  ) {
    throw new ResourceError(code, "Resource metadata patch is invalid.");
  }

  try {
    return Object.freeze({
      ...(input.name === undefined
        ? {}
        : { name: requireResourceText(input.name, "name") }),
      ...(input.description === undefined
        ? {}
        : { description: requireResourceText(input.description, "description", true) }),
      ...(input.type === undefined
        ? {}
        : { type: requireResourceText(input.type, "type") }),
    });
  } catch (error: unknown) {
    if (code === "invalid-history") {
      throw new ResourceError(
        code,
        "Resource history contains invalid metadata.",
        { cause: error },
      );
    }
    throw error;
  }
}

export function effectiveResourceChanges(
  current: ProjectResource,
  changes: ResourceMetadataPatch,
): ResourceMetadataPatch {
  return Object.freeze({
    ...(changes.name !== undefined && changes.name !== current.name
      ? { name: changes.name }
      : {}),
    ...(changes.description !== undefined && changes.description !== current.description
      ? { description: changes.description }
      : {}),
    ...(changes.type !== undefined && changes.type !== current.type
      ? { type: changes.type }
      : {}),
  });
}

export function requireResourcePrincipal(
  ctx: ResourceNodeContext,
  projectId: ProjectId,
  principal: ResourcePrincipal,
  code: "node-unavailable" | "invalid-history" | "invalid-access" = "node-unavailable",
): void {
  if (principal.kind === "main" || (principal.kind === "user" && code === "invalid-history")) return;
  if (principal.kind === "user") throw new ResourceError(code, "User principal requires the trusted user service.");
  requireResourceWorkNode(ctx, projectId, principal.nodeId, code);
}

export function requireResourceWorkNode(
  ctx: ResourceNodeContext,
  projectId: ProjectId,
  nodeId: NodeId,
  code: "node-unavailable" | "invalid-history" | "invalid-access" = "node-unavailable",
): void {
  const node = ctx.nodes.get(nodeId);
  if (
    node !== undefined
    && node.node.projectId === projectId
  ) {
    return;
  }
  throw new ResourceError(
    code,
    code === "node-unavailable"
      ? "Resource Node must be a work Node in the same Project."
      : "Resource history or access contains an unavailable Node.",
  );
}

export function requireResourceAccessNodes(
  ctx: ResourceNodeContext,
  projectId: ProjectId,
  access: ResourceAccess,
  code: "invalid-access" | "invalid-history" = "invalid-access",
): void {
  if (access.kind !== "shared") return;
  for (const nodeId of access.nodeIds) {
    requireResourceWorkNode(ctx, projectId, nodeId, code);
  }
}

function requireResourceText(value: unknown, field: string, allowEmpty = false): string {
  if (
    typeof value !== "string"
    || (!allowEmpty && value.trim().length === 0)
    || value.includes("\0")
  ) {
    throw new ResourceError(
      "invalid-resource",
      `Resource ${field} must be a non-empty string.`,
    );
  }
  return value;
}

export function requireResourceProject(
  ctx: ResourceProjectContext,
  projectId: ProjectId,
): void {
  if (ctx.projects.get(projectId) !== undefined) return;
  throw new ResourceError(
    "project-unavailable",
    "Resource Service requires an existing Project.",
  );
}

export function requireActiveResourceProject(
  ctx: ResourceProjectContext,
  projectId: ProjectId,
): void {
  if (ctx.projects.get(projectId)?.status === "active") return;
  throw new ResourceError(
    "project-unavailable",
    "Resource mutation requires an active Project.",
  );
}

export function requireResourceRevision(
  resource: ProjectResource,
  expectedRevision: number,
): void {
  if (
    Number.isSafeInteger(expectedRevision)
    && expectedRevision >= 1
    && resource.revision === expectedRevision
  ) {
    return;
  }
  throw new ResourceError(
    "stale-revision",
    "Read the current Resource before modifying it.",
  );
}

export async function requireResourceWorkspace(
  ctx: Context,
  projectId: ProjectId,
): Promise<ProjectWorkspace> {
  try {
    return await ctx.projectWorkspaces.require(projectId);
  } catch (error: unknown) {
    if (error instanceof WorkspaceError
      && (error.code === "workspace-not-found" || error.code === "workspace-unavailable")) {
      throw new ResourceError("workspace-unavailable", error.message);
    }
    throw error;
  }
}
