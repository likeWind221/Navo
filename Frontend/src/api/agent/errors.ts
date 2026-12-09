import type { AgentFailure } from "./model.js";

export class AgentCommandError extends Error {
  constructor(readonly failure: AgentFailure) {
    super(failure.message);
    this.name = "AgentCommandError";
  }
}
