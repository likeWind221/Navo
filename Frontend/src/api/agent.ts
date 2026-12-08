import type { AgentTurnInput } from "../../../Discover/shared/http/agent.js";
import type { AgentTurnV2Event } from "../../../Discover/shared/http/content.js";
import type { SessionCommandInput } from "../../../Discover/shared/http/command.js";
import type { CommandEvent } from "../../../Discover/shared/content.js";
import type { AgentApi, AgentEvent } from "../../shared/agent.js";
import { AgentCommandError } from "../../shared/agent/errors.js";
import { HttpClient, jsonBody, requestFailure } from "../../../Discover/shared/http/client.js";
import { Operations, Updates } from "./operations.js";

export function createAgentApi(http: HttpClient): AgentApi {
  const turns = new Operations();
  const commands = new Operations();
  const updates = new Updates<AgentEvent>();

  return {
    async startTurn(input) {
      if (!turns.start(input.requestId, signal => turn(input, signal))) {
        throw new AgentCommandError({ code: "turn-in-progress", message: "对话已经在运行。" });
      }
    },
    async cancelTurn(requestId) { turns.cancel(requestId); },
    async startCommand(input) {
      if (!commands.start(input.commandId, signal => command(input, signal))) {
        throw new AgentCommandError({ code: "command-in-progress", message: "命令已经在运行。" });
      }
    },
    async cancelCommand(commandId) { commands.cancel(commandId); },
    onEvent: updates.subscribe,
  };

  async function turn(input: AgentTurnInput, cancellation: AbortSignal): Promise<void> {
    const timeout = AbortSignal.timeout(120_000);
    const signal = AbortSignal.any([cancellation, timeout]);
    let turnId: string | undefined;
    try {
      for await (const { data } of http.events<AgentTurnV2Event>(sessionPath(input.sessionId) + "/turns", jsonBody(input, "POST", signal))) {
        if (data.requestId !== input.requestId || data.sessionId !== input.sessionId) continue;
        turnId = data.turnId;
        updates.publish({ type: "turn-event", event: data });
        if (terminalTurn(data)) return;
      }
      throw new Error("Turn stream ended without a terminal event.");
    } catch (error) {
      if (cancellation.aborted && turnId !== undefined) {
        updates.publish({ type: "turn-event", event: { type: "turn-cancelled", sessionId: input.sessionId, requestId: input.requestId, turnId } });
      } else {
        const failure = cancellation.aborted ? { code: "cancelled", message: "对话已停止。" } : timeout.aborted
          ? { code: "turn-timeout", message: "对话等待超时。" } : requestFailure(error);
        updates.publish({ type: "turn-error", requestId: input.requestId, failure });
      }
    }
  }

  async function command(input: SessionCommandInput, signal: AbortSignal): Promise<void> {
    let anchor: CommandEvent["anchor"] = { kind: "session" };
    try {
      for await (const { data } of http.events<CommandEvent>(sessionPath(input.sessionId) + "/commands", jsonBody(input, "POST", signal))) {
        if (data.commandId !== input.commandId || data.sessionId !== input.sessionId) continue;
        anchor = data.anchor;
        updates.publish({ type: "command-event", event: data });
        if (["command-completed", "command-cancelled", "command-failed"].includes(data.type)) return;
      }
      throw new Error("Command stream ended without a terminal event.");
    } catch (error) {
      if (signal.aborted) {
        updates.publish({ type: "command-event", event: { type: "command-cancelled", sessionId: input.sessionId,
          commandId: input.commandId, name: input.name, anchor } });
      } else {
        updates.publish({ type: "command-error", commandId: input.commandId, name: input.name, failure: requestFailure(error) });
      }
    }
  }
}

export function terminalTurn(event: AgentTurnV2Event): boolean {
  return event.type === "turn-completed" || event.type === "turn-cancelled" || event.type === "turn-failed" || event.type === "turn-truncated";
}

export function sessionPath(sessionId: string): string {
  return `/sessions/${encodeURIComponent(sessionId)}`;
}
