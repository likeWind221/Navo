export interface ProjectSessionRecoveryV1 {
  readonly projectId: string;
  readonly sessions: readonly ProjectSessionRecoveryEntryV1[];
}

export type ProjectSessionRecoveryEntryV1 =
  | {
      readonly owner: ProjectSessionOwnerV1;
      readonly status: "unestablished";
    }
  | {
      readonly owner: ProjectSessionOwnerV1;
      readonly status: "available";
      readonly sessionId: string;
      readonly lastEndedTurn: ProjectSessionTurnV1 | null;
    }
  | {
      readonly owner: ProjectSessionOwnerV1;
      readonly status: "unavailable";
      readonly sessionId: string;
      readonly reason: "not-readable";
    };

export type ProjectSessionOwnerV1 =
  | { readonly kind: "main" }
  | { readonly kind: "node"; readonly nodeId: string };

export interface ProjectSessionTurnV1 {
  readonly turnId: string;
  readonly status: "completed" | "blocked" | "cancelled" | "failed";
  readonly startedAt: string;
  readonly endedAt: string;
  readonly interruption: "host-stopped" | "context-compaction" | null;
}
