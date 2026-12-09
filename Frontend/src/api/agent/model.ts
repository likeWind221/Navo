import type { AgentTurnV2Event } from "./events.js";
import type { CommandEvent } from "./events.js";

export interface AgentApi {
  startTurn(input: AgentTurnInput): Promise<void>;
  cancelTurn(requestId: string): Promise<void>;
  startCommand(input: SessionCommandInput): Promise<void>;
  cancelCommand(commandId: string): Promise<void>;
  onEvent(listener: AgentEventListener): () => void;
}

export type AgentEventListener = (update: AgentEvent) => void;

export type AgentEvent =
  | AgentTurnEventUpdate
  | AgentCommandEventUpdate
  | AgentTurnErrorUpdate
  | AgentCommandErrorUpdate;

export interface AgentTurnEventUpdate {
  readonly type: "turn-event";
  readonly event: AgentTurnV2Event;
}

export interface AgentCommandEventUpdate {
  readonly type: "command-event";
  readonly event: CommandEvent;
}

export interface AgentTurnErrorUpdate {
  readonly type: "turn-error";
  readonly requestId: string;
  readonly failure: AgentFailure;
}

export interface AgentCommandErrorUpdate {
  readonly type: "command-error";
  readonly commandId: string;
  readonly name: string;
  readonly failure: AgentFailure;
}

export interface AgentFailure {
  readonly code: string;
  readonly message: string;
}

export interface AgentTurnInput {
  readonly sessionId: string;
  readonly requestId: string;
  readonly text: string;
}

export interface SessionCommandInput {
  readonly sessionId: string;
  readonly commandId: string;
  readonly name: string;
  readonly args: string;
}
