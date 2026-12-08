import type { Context } from "../../../lifecycle.js";

import { createResourceId } from "../../../brand/index.js";
import type {
  ResourceId,
  SessionId,
} from "../../../brand/index.js";
import type { JsonObject, JsonValue } from "../../../llm/types.js";
import {
  AgentBindingError,
  requireAgentBinding,
} from "../../../project/binding.js";
import { normalizeLibraryPath } from "../../../resource/library.js";
import { ResourceError } from "../../../resource/errors.js";
import { FileError } from "../file/errors.js";
import type {
  ProjectResource,
  ResourcePrincipal,
} from "../../../resource/model.js";
import { ToolExecutionError } from "../../errors.js";

export const RESOURCE_ID_PARAMETER: JsonObject = {
  type: "string",
  description: "Known Resource ID or an ID returned by list_resources, search_resources, or another Resource tool. A Resource name is accepted only when exactly one visible Resource has it.",
};

export interface ResourceToolCaller {
  readonly projectId: ProjectResource["projectId"];
  readonly principal: ResourcePrincipal;
}

export function requireResourceToolCaller(
  ctx: Context,
  sessionId: SessionId | undefined,
): ResourceToolCaller {
  const binding = requireAgentBinding(ctx, sessionId);
  return Object.freeze({
    projectId: binding.projectId,
    principal: binding.kind === "main"
      ? Object.freeze({ kind: "main" as const })
      : Object.freeze({ kind: "node" as const, nodeId: binding.nodeId }),
  });
}

export function resolveResourceRef(
  ctx: Context,
  caller: ResourceToolCaller,
  value: JsonValue | undefined,
): ResourceId {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw invalidResourceTool("resource_id must be a non-empty string.");
  }
  const visible = ctx.resources.listVisible(caller.projectId, caller.principal);
  if (visible.some(resource => resource.id === value)) return createResourceId(value);
  const named = visible.filter(resource => nameKey(resource.name) === nameKey(value));
  if (named.length === 1) return named[0]!.id;
  if (named.length > 1) {
    throw invalidResourceTool(
      `'${value}' matches several Resource names; use one of these Resource IDs: ${named.map(resource => resource.id).join(", ")}.`,
    );
  }
  return createResourceId(value);
}

function nameKey(value: string): string {
  return value.trim().toLowerCase();
}

export function positiveRevision(
  value: JsonValue | undefined,
): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw invalidResourceTool("expected_revision must be a positive safe integer.");
  }
  return value;
}

export function optionalText(
  value: JsonValue | undefined,
  field: string,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length === 0) {
    throw invalidResourceTool(`${field} must be a non-empty string when provided.`);
  }
  return value;
}

export function resourceArtifact(
  resource: ProjectResource,
): JsonObject {
  return {
    resource_id: String(resource.id),
    project_id: String(resource.projectId),
    owner: resource.owner.kind === "node"
      ? { kind: "node", node_id: String(resource.owner.nodeId) }
      : { kind: resource.owner.kind },
    name: resource.name,
    description: resource.description,
    type: resource.type,
    access: resource.access.kind === "shared"
      ? {
          kind: "shared",
          node_ids: resource.access.nodeIds.map(String),
        }
      : { kind: resource.access.kind },
    revision: resource.revision,
  };
}

export function resourceToolFailure(error: unknown): never {
  if (error instanceof ToolExecutionError) throw error;
  if (error instanceof AgentBindingError) {
    throw new ToolExecutionError(
      error.message,
      "This Resource capability requires the current Main or Node Agent Session.",
      { cause: error },
    );
  }
  if (error instanceof FileError) {
    throw new ToolExecutionError(error.message, error.modelMessage, { cause: error });
  }
  if (error instanceof ResourceError) {
    throw new ToolExecutionError(
      error.message,
      resourceErrorMessage(error),
      { cause: error },
    );
  }
  if (error instanceof Error) {
    throw new ToolExecutionError(
      error.message,
      "The Resource operation failed.",
      { cause: error },
    );
  }
  throw new ToolExecutionError(
    "Unknown Resource capability failure.",
    "The Resource operation failed.",
  );
}

export function invalidResourceTool(message: string): ToolExecutionError {
  return new ToolExecutionError(
    `Invalid Resource tool request: ${message}`,
    `The Resource request is invalid: ${message}`,
  );
}

function resourceErrorMessage(error: ResourceError): string {
  switch (error.code) {
    case "resource-not-owned":
      return "Only the Resource owner may update or delete it. Resources shared with you are read-only.";
    case "stale-revision":
      return "The Resource changed since the version you read. Fetch it again and retry with the current revision.";
    case "resource-unavailable":
      return "The Resource is unavailable in the current Project or you do not have permission to read it.";
    case "resource-content-unavailable":
      return `The Resource content is unavailable or violates its file boundary: ${error.message}`;
    case "project-unavailable":
      return "The Resource operation requires the current Project to be active.";
    case "workspace-unavailable":
      return "The current Project has no bound Workspace.";
    case "node-unavailable":
      return "The current Node is not a valid work Node in this Project.";
    case "invalid-resource":
      return `The Resource request is invalid: ${error.message}`;
    case "invalid-access":
      return "The requested Resource access change is not allowed.";
    default:
      return "The Resource operation was rejected by the Project Resource domain.";
  }
}

export function resourceToolLimit(value: JsonValue | undefined, fallback: number, field: string): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > 100) {
    throw invalidResourceTool(`${field} must be an integer from 1 through 100.`);
  }
  return value;
}

export function resourceToolFolder(value: JsonValue | undefined): string | undefined {
  if (value === undefined || value === "") return value;
  return normalizeLibraryPath(value);
}
