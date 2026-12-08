import type { Context } from "../lifecycle.js";

import type { SessionAgentContext, TurnModelConfig } from "../Agent/types.js";
import type { SessionId } from "../brand/index.js";
import { resolveAgentBinding } from "../project/binding.js";
import { CommandError } from "./errors.js";

export interface SessionContextResolverConfig {
  readonly agent?: {
    readonly model: TurnModelConfig;
    readonly systemPrompt?: string;
    readonly toolNames?: readonly string[];
  };
}

declare module "../lifecycle.js" {
  interface Context {
    sessionContexts: SessionContextResolver;
  }
}

/** Resolves the execution context a Session would use without starting any work. */
export class SessionContextResolver {
  private readonly agent: SessionAgentContext | undefined;

  constructor(private readonly ctx: Context, config: SessionContextResolverConfig = {}) {
    this.agent = config.agent === undefined ? undefined : Object.freeze({
      model: snapshotModel(config.agent.model),
      systemPrompt: config.agent.systemPrompt ?? "",
      toolNames: Object.freeze([...(config.agent.toolNames ?? [])]),
    });
  }

  resolve(sessionId: SessionId): SessionAgentContext {
    const binding = resolveAgentBinding(this.ctx, sessionId);
    if (binding?.kind === "main") return this.ctx.mainSessions.resolveContext(sessionId);
    if (binding?.kind === "node") return this.ctx.nodeSessions.resolveContext(sessionId);
    if (this.agent === undefined) {
      throw new CommandError(
        "command-failed",
        `Session '${sessionId}' has no resolvable agent context.`,
      );
    }
    return this.agent;
  }
}

function snapshotModel(value: TurnModelConfig): TurnModelConfig {
  if (typeof value.provider !== "string" || !value.provider.trim()
      || typeof value.model !== "string" || !value.model.trim()) {
    throw new TypeError("Session context requires a non-empty model provider and name.");
  }
  return Object.freeze(structuredClone(value));
}
