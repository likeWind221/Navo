import type { JsonValue } from "../../Discover/shared/http/shape.js";
import type {
  SessionContextFollowEventV1,
  SessionContextFollowInputV1,
  SessionContextInputV1,
  SessionContextSnapshotV1,
  SessionFailureCode,
  SessionHistoryInputV1,
  SessionHistoryV1,
} from "../../Discover/shared/http/session.js";

export interface SessionApi {
  getContext(input: SessionContextInputV1): Promise<SessionResult<SessionContextSnapshotV1>>;
  getHistory(input: SessionHistoryInputV1): Promise<SessionResult<SessionHistoryV1>>;
  startContextFollow(
    input: SessionContextFollowInputV1,
  ): Promise<SessionResult<SessionFollowHandle>>;
  cancelContextFollow(subscriptionId: string): Promise<SessionResult<null>>;
  onContextEvent(listener: SessionEventListener): () => void;
}

export interface SessionFollowHandle {
  readonly subscriptionId: string;
}

export type SessionResult<T> = SessionSuccess<T> | SessionFailed;

export interface SessionSuccess<T> {
  readonly type: "ok";
  readonly value: T;
}

export interface SessionFailed {
  readonly type: "failed";
  readonly failure: SessionFailure;
}

export interface SessionFailure {
  readonly code: SessionClientFailureCode;
  readonly message: string;
  readonly details?: Readonly<Record<string, JsonValue>>;
}

export type SessionClientFailureCode =
  | SessionFailureCode
  | "invalid-input"
  | "invalid-output"
  | "host-unavailable"
  | "bridge-closed";

export type SessionEventListener = (event: SessionEvent) => void;

export type SessionEvent = SessionContextEvent | SessionFollowError;

export interface SessionContextEvent {
  readonly type: "context-event";
  readonly subscriptionId: string;
  readonly event: SessionContextFollowEventV1;
}

export interface SessionFollowError {
  readonly type: "context-follow-error";
  readonly subscriptionId: string;
  readonly failure: SessionFailure;
}

const SESSION_FAILURE_CODES: readonly SessionFailureCode[] = [
  "session-context-unavailable",
  "history-changed",
  "internal",
];

export function isSessionFailureCode(value: unknown): value is SessionFailureCode {
  return (SESSION_FAILURE_CODES as readonly unknown[]).includes(value);
}
