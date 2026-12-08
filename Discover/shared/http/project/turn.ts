import type { AgentTurnV2Event } from "../content.js";
import { createTurnOutputValidator } from "../content/stream.js";
import { ValidationError } from "../errors.js";
import type { OutputValidator } from "../shape.js";
import type { ProjectTurnInput } from "../project.js";
import { requireBoundedString, requireRecord } from "../validation.js";

export function createProjectTurnOutputValidator(input: ProjectTurnInput): OutputValidator<AgentTurnV2Event> {
  let inner: OutputValidator<AgentTurnV2Event> | undefined;
  return {
    parse(value: unknown): AgentTurnV2Event {
      if (inner === undefined) {
        const sessionId = requireBoundedString(requireRecord(value, "turn event").sessionId, "sessionId", 128);
        inner = createTurnOutputValidator({ sessionId, requestId: input.requestId, text: input.text });
      }
      return inner.parse(value);
    },
    end(): void {
      if (inner === undefined) throw new ValidationError("invalid-output", "Project turn ended without events");
      inner.end();
    },
  };
}
