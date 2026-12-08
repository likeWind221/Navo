import type {
  AutoRunSnapshotV1,
  NodeReviewInput,
  NodeV1,
  ProjectCreateInput,
  ProjectDetailV1,
  ProjectFailureCode,
  ProjectListV1,
  ProjectRefInput,
  ProjectSummaryV1,
  ProjectFollowV1,
  ProjectTurnInput,
} from "../../Discover/shared/http/project.js";
import type { AgentTurnV2Event } from "../../Discover/shared/http/content.js";
import type { ProjectSessionRecoveryV1 } from "../../Discover/shared/http/project/session.js";

export interface ProjectApi {
  list(): Promise<ProjectResult<ProjectListV1>>;
  create(input: ProjectCreateInput): Promise<ProjectResult<ProjectSummaryV1>>;
  get(input: ProjectRefInput): Promise<ProjectResult<ProjectDetailV1>>;
  getSessions(input: ProjectRefInput): Promise<ProjectResult<ProjectSessionRecoveryV1>>;
  review(input: NodeReviewInput): Promise<ProjectResult<NodeV1>>;
  autoRunStart(input: ProjectRefInput): Promise<ProjectResult<AutoRunSnapshotV1>>;
  autoRunPause(input: ProjectRefInput): Promise<ProjectResult<AutoRunSnapshotV1>>;
  autoRunResume(input: ProjectRefInput): Promise<ProjectResult<AutoRunSnapshotV1>>;
  autoRunGet(input: ProjectRefInput): Promise<ProjectResult<AutoRunSnapshotV1 | null>>;
  chooseWorkspace(): Promise<ProjectResult<string | null>>;
  startTurn(input: ProjectTurnInput): Promise<ProjectResult<ProjectStreamHandle>>;
  cancel(operationId: string): Promise<ProjectResult<null>>;
  startFollow(input: ProjectRefInput): Promise<ProjectResult<ProjectStreamHandle>>;
  onEvent(listener: ProjectEventListener): () => void;
  activeNode?(projectId: string, nodeId: string): Promise<ActiveNodeRun | null>;
  observeNode?(projectId: string, run: ActiveNodeRun): string;
  detach?(operationId: string): void;
}

export interface ActiveNodeRun {
  readonly runId: string;
  readonly requestId: string;
  readonly text: string;
}

export interface ProjectStreamHandle { readonly subscriptionId: string; }
export type ProjectEventListener = (event: ProjectEvent) => void;
export type ProjectEvent =
  | { readonly type: "turn-event"; readonly operationId: string; readonly projectId: string; readonly event: AgentTurnV2Event }
  | { readonly type: "turn-error"; readonly operationId: string; readonly projectId: string; readonly failure: ProjectFailure }
  | { readonly type: "follow-snapshot"; readonly operationId: string; readonly projectId: string; readonly snapshot: ProjectFollowV1 }
  | { readonly type: "follow-error"; readonly operationId: string; readonly projectId: string; readonly failure: ProjectFailure };

export type ProjectResult<T> = ProjectSuccess<T> | ProjectFailed;

export interface ProjectSuccess<T> {
  readonly type: "ok";
  readonly value: T;
}

export interface ProjectFailed {
  readonly type: "failed";
  readonly failure: ProjectFailure;
}

export interface ProjectFailure {
  readonly code: ProjectClientFailureCode;
  readonly message: string;
}

export type ProjectClientFailureCode = ProjectFailureCode | ClientFailureCode;

export type ClientFailureCode = "cancelled" | "host-unavailable" | "invalid-input" | "invalid-output" | "bridge-closed";

const PROJECT_FAILURE_CODES: readonly ProjectFailureCode[] = [
  "invalid-request",
  "project-not-found",
  "node-not-found",
  "project-unavailable",
  "turn-active",
  "invalid-state",
  "revision-conflict",
  "workspace-conflict",
  "workspace-invalid",
  "runtime-unavailable",
  "auto-run-active",
  "auto-run-not-found",
  "auto-run-not-paused",
  "auto-run-unavailable",
  "internal",
];

export function isProjectFailureCode(value: unknown): value is ProjectFailureCode {
  return (PROJECT_FAILURE_CODES as readonly unknown[]).includes(value);
}
