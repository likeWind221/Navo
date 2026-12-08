import type { ProjectFailureCode } from "../../../../shared/http/project.js";
import { NodeError, type NodeErrorCode } from "../../../node/errors.js";
import { ProjectError, type ProjectErrorCode } from "../../../project/errors.js";
import { WorkspaceError, type WorkspaceErrorCode } from "../../../workspace/errors.js";
import { HttpFailure } from "../transport.js";

const projectCodes: Partial<Record<ProjectErrorCode, ProjectFailureCode>> = {
  "project-not-found": "project-not-found",
  "project-unavailable": "project-unavailable",
  "auto-run-active": "auto-run-active",
  "auto-run-not-found": "auto-run-not-found",
  "auto-run-not-paused": "auto-run-not-paused",
  "auto-run-unavailable": "auto-run-unavailable",
  "turn-active": "turn-active",
  "runtime-unavailable": "runtime-unavailable",
  "invalid-event-stream": "invalid-request",
  "invalid-message": "invalid-request",
};

const nodeCodes: Partial<Record<NodeErrorCode, ProjectFailureCode>> = {
  "node-not-found": "node-not-found",
  "project-unavailable": "project-unavailable",
  "invalid-state": "invalid-state",
  "node-already-bound": "invalid-state",
  "node-session-required": "invalid-state",
  "stale-revision": "revision-conflict",
  "invalid-message": "invalid-request",
  "node-session-service-unavailable": "runtime-unavailable",
  "node-context-unavailable": "runtime-unavailable",
};

const workspaceCodes: Partial<Record<WorkspaceErrorCode, ProjectFailureCode>> = {
  "project-not-found": "project-not-found",
  "workspace-conflict": "workspace-conflict",
  "invalid-config": "workspace-invalid",
  "path-not-allowed": "workspace-invalid",
  "not-found": "workspace-invalid",
  "not-a-directory": "workspace-invalid",
  "permission-denied": "workspace-invalid",
  "workspace-unavailable": "workspace-invalid",
};

export function toProjectFailure(error: unknown): HttpFailure {
  if (error instanceof HttpFailure) return error;
  const code = error instanceof ProjectError ? projectCodes[error.code]
    : error instanceof NodeError ? nodeCodes[error.code]
      : error instanceof WorkspaceError ? workspaceCodes[error.code]
        : undefined;
  if (code === undefined || !(error instanceof Error)) {
    process.stderr.write(`[kernel-host] project request failed: ${describe(error)}\n`);
    return projectFailure("internal", "Project operation failed.");
  }
  return projectFailure(code, error.message);
}

export function projectFailure(code: ProjectFailureCode, message: string): HttpFailure {
  const status: Record<ProjectFailureCode, number> = {
    "invalid-request": 400,
    "project-not-found": 404,
    "node-not-found": 404,
    "project-unavailable": 409,
    "turn-active": 409,
    "invalid-state": 409,
    "revision-conflict": 409,
    "workspace-conflict": 409,
    "workspace-invalid": 422,
    "runtime-unavailable": 503,
    "auto-run-active": 409,
    "auto-run-not-found": 404,
    "auto-run-not-paused": 409,
    "auto-run-unavailable": 409,
    internal: 500,
  };
  return new HttpFailure(status[code], code, message);
}

function describe(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : "Unknown failure";
}
