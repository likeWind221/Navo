export type SessionFailureCode =
  | "session-context-unavailable"
  | "history-changed"
  | "session-not-found"
  | "session-not-ordinary"
  | "session-archived"
  | "session-active"
  | "session-revision-conflict"
  | "session-catalog-changed"
  | "session-unavailable"
  | "session-invalid-title"
  | "internal";

export interface SessionContextInputV1 {
  readonly sessionId: string;
}

export interface SessionContextSnapshotV1 {
  readonly sessionId: string;
  readonly eventSequence: number;
  readonly surfaceGeneration: number;
  readonly measuredAt: string;
  readonly measurement: SessionContextMeasurementV1;
  readonly budget: SessionContextBudgetV1;
}

export interface SessionContextMeasurementV1 {
  readonly usedTokens: number;
  readonly estimatedRequestTokens: number;
  readonly basis: "usage" | "estimate";
}

export type SessionContextBudgetV1 =
  | {
      readonly kind: "enabled";
      readonly contextWindow?: number;
      readonly reservedOutputTokens: number;
      readonly thresholdTokens: number;
      readonly retainTokens: number;
      readonly exceeded: boolean;
    }
  | {
      readonly kind: "disabled";
      readonly reason: "missing-capacity" | "no-pressure-budget";
    };

export interface SessionContextFollowInputV1 {
  readonly sessionId: string;
}

export type SessionContextFollowEventV1 =
  | { readonly type: "snapshot"; readonly snapshot: SessionContextSnapshotV1 }
  | { readonly type: "context-updated"; readonly snapshot: SessionContextSnapshotV1 }
  | { readonly type: "compaction-event"; readonly event: SessionCompactionEventV1 };

export type SessionCompactionEventV1 =
  | {
      readonly kind: "started";
      readonly sessionId: string;
      readonly sequence: number;
      readonly timestamp: string;
      readonly compactionId: string;
      readonly trigger: "pressure" | "overflow" | "manual";
      readonly coveredStart: number;
      readonly coveredEnd: number;
      readonly turnId?: string;
    }
  | {
      readonly kind: "checkpoint";
      readonly sessionId: string;
      readonly sequence: number;
      readonly timestamp: string;
      readonly compactionId: string;
      readonly coveredStart: number;
      readonly coveredEnd: number;
      readonly summaryVersion: 1;
      readonly surfaceGeneration: number;
    }
  | {
      readonly kind: "ended";
      readonly sessionId: string;
      readonly sequence: number;
      readonly timestamp: string;
      readonly compactionId: string;
      readonly status: "completed" | "failed" | "cancelled" | "interrupted";
      readonly beforeTokens?: number;
      readonly afterTokens?: number;
      readonly summaryTokens?: number;
      readonly provider?: string;
      readonly model?: string;
      readonly failure?: { readonly code: string; readonly message: string };
    };

export interface SessionHistoryInputV1 {
  readonly sessionId: string;
  readonly limit: number;
  readonly cursor?: SessionHistoryCursorV1;
}

export interface SessionHistoryCursorV1 {
  readonly surfaceGeneration: number;
  readonly offset: number;
}

export type SessionHistoryEntryV1 =
  | {
      readonly kind: "message";
      readonly sequence: number;
      readonly timestamp: string;
      readonly message: SessionHistoryMessageV1;
    }
  | {
      readonly kind: "summary-checkpoint";
      readonly sequence: number;
      readonly timestamp: string;
      readonly message: SessionHistoryMessageV1;
      readonly compactionId: string;
      readonly coveredStart: number;
      readonly coveredEnd: number;
      readonly summaryVersion: 1;
    };

export interface SessionHistoryV1 {
  readonly sessionId: string;
  readonly surfaceGeneration: number;
  readonly entries: readonly SessionHistoryEntryV1[];
  readonly nextCursor: SessionHistoryCursorV1 | null;
}

export interface SessionHistoryMessageV1 {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly content: readonly SessionHistoryContentV1[];
}

export type SessionHistoryContentV1 =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "reasoning"; readonly text: string }
  | {
      readonly type: "tool-call";
      readonly id: string;
      readonly name: string;
      readonly arguments: string;
    }
  | {
      readonly type: "tool-result";
      readonly toolCallId: string;
      readonly content: readonly SessionHistoryContentV1[];
      readonly isError: boolean;
    };
