import { ValidationError } from "./errors.js";
import { exactKeys, requireBoundedString, requireRecord } from "./validation.js";

export interface AgentTurnInput {
  readonly sessionId: string;
  readonly requestId: string;
  readonly text: string;
}

export const AGENT_TEXT_MAX_CHARS = 32_768;

export function parseAgentTurnInput(value: unknown): AgentTurnInput {
  const input = requireRecord(value, "agent.turn input");
  if (!exactKeys(input, ["sessionId", "requestId", "text"])) {
    return invalid("Malformed agent.turn input");
  }
  return {
    sessionId: requireBoundedString(input.sessionId, "sessionId", 128),
    requestId: requireBoundedString(input.requestId, "requestId", 128),
    text: requireBoundedString(input.text, "text", AGENT_TEXT_MAX_CHARS),
  };
}

function invalid(message: string): never {
  throw new ValidationError("invalid-input", message);
}
