import { ValidationError } from "./errors.js";
import { exactKeys, requireBoundedString, requireRecord } from "./validation.js";

import { DISPLAY_SUMMARY_MAX_CHARS } from "../content.js";
import type { DisplayFailure } from "../content.js";
export { DISPLAY_SUMMARY_MAX_CHARS } from "../content.js";
export type { DisplayFailure } from "../content.js";

export function parseDisplayFailure(value: unknown): DisplayFailure {
  const failure = requireRecord(value, "display failure");
  if (!exactKeys(failure, ["code", "message"])) throw new ValidationError("invalid-input", "Malformed event fields");
  return { code: requireBoundedString(failure.code, "failure code", 128),
    message: requireBoundedString(failure.message, "failure message", DISPLAY_SUMMARY_MAX_CHARS) };
}
