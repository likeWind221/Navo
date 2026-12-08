import type { AgentTurnV2Event } from "./content.js";
import type { ValidationContract, OutputValidator } from "./shape.js";
import { ValidationError } from "./errors.js";
import { parseAgentTurnEvent } from "./content/stream.js";
import { createProjectTurnOutputValidator } from "./project/turn.js";
export { projectAutoRunFollowContract } from "./project/autorun.js";
export type { AutoRunFollowEventV1 } from "./project/autorun.js";
export { projectSessionRecoveryContract } from "./project/session.js";
export type {
  ProjectSessionOwnerV1,
  ProjectSessionRecoveryV1,
  ProjectSessionRecoveryEntryV1,
  ProjectSessionRecoveryInputV1,
  ProjectSessionTurnV1,
} from "./project/session.js";
import {
  parseProjectCreateInput,
  parseProjectDetail,
  parseProjectFollow,
  parseProjectList,
  parseProjectMailbox,
  parseProjectMailboxInput,
  parseProjectRefInput,
  parseProjectResources,
  parseProjectSummary,
  parseProjectAutoRunSnapshot,
  parseProjectAutoRunSnapshotOrNull,
  parseEmptyInput,
  parseNodeReviewInput,
  parseNode,
  parseProjectTurnInput,
} from "./project/validation.js";

export const projectListContract: ValidationContract<ProjectListInput, ProjectListV1> = Object.freeze({
  name: "project.list.v1",
  parseInput: parseEmptyInput,
  parseOutput: parseProjectList,
  createOutputValidator: () => singleOutput(parseProjectList),
});

export const projectCreateContract: ValidationContract<ProjectCreateInput, ProjectSummaryV1> = Object.freeze({
  name: "project.create.v1",
  parseInput: parseProjectCreateInput,
  parseOutput: parseProjectSummary,
  createOutputValidator: () => singleOutput(parseProjectSummary),
});

export const projectGetContract: ValidationContract<ProjectRefInput, ProjectDetailV1> = Object.freeze({
  name: "project.get.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectDetail,
  createOutputValidator: () => singleOutput(parseProjectDetail),
});

export const projectMailboxContract: ValidationContract<ProjectMailboxInput, ProjectMailboxV1> = Object.freeze({
  name: "project.mailbox.v1",
  parseInput: parseProjectMailboxInput,
  parseOutput: parseProjectMailbox,
  createOutputValidator: () => singleOutput(parseProjectMailbox),
});

export const projectResourcesContract: ValidationContract<ProjectRefInput, ProjectResourcesV1> = Object.freeze({
  name: "project.resources.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectResources,
  createOutputValidator: () => singleOutput(parseProjectResources),
});

export const projectTurnContract: ValidationContract<ProjectTurnInput, AgentTurnV2Event> = Object.freeze({
  name: "project.turn.v1",
  parseInput: parseProjectTurnInput,
  parseOutput: (value: unknown) => parseAgentTurnEvent(value),
  createOutputValidator: createProjectTurnOutputValidator,
});

export const projectNodeReviewContract: ValidationContract<NodeReviewInput, NodeV1> = Object.freeze({
  name: "project.node.review.v1",
  parseInput: parseNodeReviewInput,
  parseOutput: parseNode,
  createOutputValidator: () => singleOutput(parseNode),
});

export const projectAutoRunStartContract: ValidationContract<ProjectRefInput, AutoRunSnapshotV1> = Object.freeze({
  name: "project.autorun.start.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectAutoRunSnapshot,
  createOutputValidator: () => singleOutput(parseProjectAutoRunSnapshot),
});

export const projectAutoRunPauseContract: ValidationContract<ProjectRefInput, AutoRunSnapshotV1> = Object.freeze({
  name: "project.autorun.pause.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectAutoRunSnapshot,
  createOutputValidator: () => singleOutput(parseProjectAutoRunSnapshot),
});

export const projectAutoRunResumeContract: ValidationContract<ProjectRefInput, AutoRunSnapshotV1> = Object.freeze({
  name: "project.autorun.resume.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectAutoRunSnapshot,
  createOutputValidator: () => singleOutput(parseProjectAutoRunSnapshot),
});

export const projectAutoRunGetContract: ValidationContract<ProjectRefInput, AutoRunSnapshotV1 | null> = Object.freeze({
  name: "project.autorun.get.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectAutoRunSnapshotOrNull,
  createOutputValidator: () => singleOutput(parseProjectAutoRunSnapshotOrNull),
});

export const projectFollowContract: ValidationContract<ProjectRefInput, ProjectFollowV1> = Object.freeze({
  name: "project.follow.v1",
  parseInput: parseProjectRefInput,
  parseOutput: parseProjectFollow,
  createOutputValidator: () => {
    let received = false;
    return {
      parse(value: unknown) {
        received = true;
        return parseProjectFollow(value);
      },
      end() {
        if (!received) throw new ValidationError("invalid-output", "Project follow ended before its baseline");
      },
    };
  },
});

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

export type ProjectListInput = Readonly<Record<string, never>>;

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

export interface ProjectMailboxInput {
  readonly projectId: string;
  readonly afterSequence: number | null;
  readonly limit: number;
}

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

export interface ProjectMailboxV1 {
  readonly messages: readonly ProjectMessageV1[];
  readonly nextSequence: number | null;
}

export interface ProjectMessageV1 {
  readonly messageId: string;
  readonly sequence: number;
  readonly timestamp: string;
  readonly sender: ProjectParticipantV1;
  readonly recipient: ProjectParticipantV1;
  readonly body: string;
}

export type ProjectParticipantV1 =
  | { readonly kind: "main" }
  | { readonly kind: "node"; readonly nodeId: string };

export interface ProjectResourcesV1 {
  readonly resources: readonly ProjectResourceV1[];
}

export interface ProjectResourceV1 {
  readonly resourceId: string;
  readonly owner: ProjectResourceOwnerV1;
  readonly name: string;
  readonly description: string;
  readonly type: string;
  readonly entryRef: string;
  readonly access: ProjectResourceAccessV1;
  readonly revision: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ProjectResourceOwnerV1 = ProjectParticipantV1 | { readonly kind: "user" };

export type ProjectResourceAccessV1 =
  | { readonly kind: "private" }
  | { readonly kind: "shared"; readonly nodeIds: readonly string[] }
  | { readonly kind: "public" };

export const PROJECT_NAME_MAX_CHARS = 80;
export const PROJECT_GOAL_MAX_CHARS = 8_000;
export const PROJECT_WORKSPACE_ROOT_MAX_CHARS = 4_096;
export const PROJECT_MAILBOX_PAGE_MAX = 100;
export const PROJECT_REVIEW_REASON_MAX_CHARS = 4_000;

function singleOutput<T>(parse: (value: unknown) => T): OutputValidator<T> {
  let received = false;
  return {
    parse(value) {
      if (received) throw new ValidationError("invalid-output", "Project method returns exactly one item");
      received = true;
      return parse(value);
    },
    end() {
      if (!received) throw new ValidationError("invalid-output", "Project method ended without a result");
    },
  };
}
