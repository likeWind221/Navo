import type { SessionFailureCode } from "../../../../shared/http/session.js";
import { OrdinarySessionDirectoryError } from "../../../session/directory.js";
import { HttpFailure } from "../transport.js";

export function sessionFailure(
  code: SessionFailureCode,
  message: string,
  details: Readonly<Record<string, unknown>> = {},
): HttpFailure {
  const status = code === "internal" ? 500
    : code === "session-invalid-title" ? 400
    : code === "session-not-found" || code === "session-unavailable" || code === "session-context-unavailable" ? 404
    : 409;
  return new HttpFailure(status, code, message, details);
}

export function toSessionFailure(error: unknown): HttpFailure {
  if (error instanceof HttpFailure) return error;
  if (error instanceof OrdinarySessionDirectoryError) return sessionFailure(error.code, error.message);
  process.stderr.write(`[kernel-host] session method failed: ${describe(error)}\n`);
  return sessionFailure("internal", "Session operation failed.");
}

function describe(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : "Unknown failure";
}
