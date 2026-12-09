export type ProjectFailureCode =
  | "invalid-request"
  | "project-not-found"
  | "node-not-found"
  | "project-unavailable"
  | "turn-active"
  | "invalid-state"
  | "revision-conflict"
  | "workspace-conflict"
  | "workspace-invalid"
  | "runtime-unavailable"
  | "auto-run-active"
  | "auto-run-not-found"
  | "auto-run-not-paused"
  | "auto-run-unavailable"
  | "internal";

export interface ProjectCreateInput {
  readonly name: string;
  readonly goal: string | null;
  readonly workspaceRoot: string;
}

export interface ProjectRefInput {
  readonly projectId: string;
}

export interface AutoRunSnapshotV1 {
  readonly runId: string;
  readonly projectId: string;
  readonly status: "running" | "paused" | "completed";
  readonly nodeTurns: number;
  readonly mainTurns: number;
  readonly currentTarget: AutoRunTargetV1 | null;
  readonly reason: AutoRunStopReasonV1 | null;
}

export type AutoRunTargetV1 =
  | { readonly kind: "main" }
  | { readonly kind: "node"; readonly nodeId: string };

export type AutoRunStopReasonV1 =
  | "roadmap-complete"
  | "no-eligible-node"
  | "review-escalated"
  | "review-undecided"
  | "turn-failed"
  | "turn-cancelled"
  | "turn-interrupted"
  | "turn-blocked"
  | "node-turn-limit"
  | "main-turn-limit"
  | "human-paused"
  | "project-unavailable"
  | "busy"
  | "aborted";

export interface ProjectTurnInput {
  readonly projectId: string;
  readonly requestId: string;
  readonly text: string;
  readonly target: ProjectTurnTarget;
}

export type ProjectTurnTarget =
  | { readonly kind: "main" }
  | { readonly kind: "node"; readonly nodeId: string }
  | { readonly kind: "review"; readonly nodeId: string };

export interface NodeReviewInput {
  readonly projectId: string;
  readonly nodeId: string;
  readonly action: "complete" | "skip" | "rework";
  readonly reason: string;
  readonly reviewedRevision: number;
}

export interface ProjectListV1 {
  readonly projects: readonly ProjectSummaryV1[];
}

export interface ProjectSummaryV1 {
  readonly projectId: string;
  readonly name: string;
  readonly goal: string | null;
  readonly workspaceRoot: string | null;
  readonly status: "active" | "archived";
  readonly revision: number;
  readonly createdAt: string;
}

export interface ProjectDetailV1 {
  readonly project: ProjectSummaryV1;
  readonly main: ProjectMainV1;
  readonly roadmap: RoadmapV1 | null;
}

export interface ProjectFollowV1 {
  readonly detail: ProjectDetailV1;
  readonly mailboxSequence: number;
  readonly resourceRevision: number;
}

export interface ProjectMainV1 {
  readonly sessionId: string;
  readonly turnActive: boolean;
}

export interface RoadmapV1 {
  readonly revision: number;
  readonly nodes: readonly NodeV1[];
  readonly edges: readonly RoadmapEdgeV1[];
}

export interface RoadmapEdgeV1 {
  readonly from: string;
  readonly to: string;
}

export interface NodeV1 {
  readonly nodeId: string;
  readonly revision: number;
  readonly requirement: "required" | "optional";
  readonly status: NodeStatusV1;
  readonly title: string;
  readonly description: string;
  readonly acceptanceCriteria: readonly string[];
  readonly hasSession: boolean;
  readonly turnActive: boolean;
  readonly actions: NodeActionsV1;
  readonly confirmation: NodeConfirmationV1 | null;
  readonly submission: NodeSubmissionV1 | null;
  readonly pendingFeedback: NodeFeedbackV1 | null;
  readonly review: NodeReviewV1 | null;
  readonly reworkCount: number;
  readonly reviewPending: boolean;
}

export type NodeStatusV1 = "locked" | "idle" | "working" | "submitted" | "completing" | "skipped";

export interface NodeActionsV1 {
  readonly run: boolean;
  readonly complete: boolean;
  readonly skip: boolean;
  readonly rework: boolean;
  readonly review: boolean;
}

export interface NodeConfirmationV1 {
  readonly confirmedBy: string;
  readonly reason: string;
  readonly reviewedRevision: number;
}

export interface NodeSubmissionV1 {
  readonly summary: string;
  readonly resourceIds: readonly string[];
  readonly criteria: readonly NodeCriterionCheckV1[];
  readonly remaining: readonly string[];
  readonly submittedAt: string;
}

export interface NodeCriterionCheckV1 {
  readonly criterion: string;
  readonly satisfied: boolean;
  readonly note: string;
}

export interface NodeReviewV1 {
  readonly decision: "complete" | "rework" | "skip" | "escalate";
  readonly reason: string;
  readonly turnId: string | null;
  readonly reviewedRevision: number;
  readonly reviewedAt: string;
}

export interface NodeFeedbackV1 {
  readonly requestedBy: string;
  readonly feedback: string;
  readonly reviewedRevision: number;
  readonly requestedAt: string;
}

export type ProjectParticipantV1 =
  | { readonly kind: "main" }
  | { readonly kind: "node"; readonly nodeId: string };

export type ProjectResourceOwnerV1 = ProjectParticipantV1 | { readonly kind: "user" };

export type ProjectResourceAccessV1 =
  | { readonly kind: "private" }
  | { readonly kind: "shared"; readonly nodeIds: readonly string[] }
  | { readonly kind: "public" };

export const PROJECT_NAME_MAX_CHARS = 80;

export const PROJECT_GOAL_MAX_CHARS = 8_000;

export const PROJECT_WORKSPACE_ROOT_MAX_CHARS = 4_096;

export const PROJECT_REVIEW_REASON_MAX_CHARS = 4_000;
