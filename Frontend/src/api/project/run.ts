import type { AgentTurnV2Event } from "../agent/events.js";
import type { NodeV1 } from "./wire.js";

export type RunStatus = "running" | "cancelling" | "completed" | "cancelled" | "failed" | "interrupted";

export interface NodeRunSnapshot {
  readonly runId: string;
  readonly projectId: string;
  readonly nodeId: string;
  readonly status: RunStatus;
  readonly sequence: number;
  readonly output: string;
  readonly failure: string | null;
}

export interface HttpNode {
  readonly node: NodeV1;
  readonly runId: string | null;
}

export type RunEvent =
  | { readonly sequence: number; readonly type: "status"; readonly status: RunStatus }
  | { readonly sequence: number; readonly type: "text"; readonly text: string }
  | { readonly sequence: number; readonly type: "turn"; readonly event: AgentTurnV2Event };
