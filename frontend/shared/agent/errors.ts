import type { AgentFailure } from "../agent.js";

export class AgentCommandError extends Error {
  constructor(readonly failure: AgentFailure) {
    super(failure.message);
    this.name = "AgentCommandError";
  }
}
