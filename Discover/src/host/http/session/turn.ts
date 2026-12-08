import type { Context } from "../../../lifecycle.js";

import type { AgentTurnV2Event } from "../../../../shared/http/content.js";
import type { AgentTurnInput } from "../../../../shared/http/agent.js";
import {
  createMessageId,
  createSessionId,
} from "../../../brand/index.js";
import type {
  TurnModelConfig,
} from "../../../Agent/types.js";
import { StreamEventQueue } from "../queue.js";
import { beginOrdinaryActivity } from "../../../session/directory.js";
import { toSessionFailure } from "./failure.js";

export interface SessionTurnConfig {
  readonly model: TurnModelConfig;
  readonly systemPrompt?: string;
  readonly toolNames?: readonly string[];
}

export function createSessionTurnHandler(
  ctx: Context,
  config: SessionTurnConfig,
) {
  return async function* sessionTurn(input: AgentTurnInput, signal: AbortSignal) {
    const events = new StreamEventQueue<AgentTurnV2Event>();
    const controller = new AbortController();
    const sessionId = createSessionId(input.sessionId);
    let release: (() => void) | undefined;
    try {
      release = beginOrdinaryActivity(ctx, sessionId);
    } catch (error: unknown) {
      throw toSessionFailure(error);
    }
    const execution = ctx.agentRuntime.runTurn({
      sessionId,
      requestId: input.requestId,
      userMessage: {
        id: createMessageId(input.requestId),
        role: "user",
        content: [{ type: "text", text: input.text }],
      },
      model: config.model,
      ...(config.systemPrompt === undefined
        ? {} : { systemPrompt: config.systemPrompt }),
      ...(config.toolNames === undefined ? {} : { toolNames: config.toolNames }),
      signal: AbortSignal.any([signal, controller.signal]),
      onEvent(event) {
        if ("commandId" in event) return false;
        events.push(event);
        return true;
      },
    }).then(
      () => events.end(),
      error => events.fail(error),
    );
    try {
      for await (const event of events) yield event;
    } finally {
      controller.abort();
      await execution;
      release?.();
    }
  };
}
