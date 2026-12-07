import type { NodeV1 } from "./project.js";

export type RunStatus = "running" | "cancelling" | "completed" | "cancelled" | "failed" | "interrupted";
export const RUN_OUTPUT_MAX_CHARS = 64_000;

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
  | { readonly sequence: number; readonly type: "text"; readonly text: string };

export const isActiveRun = (status: RunStatus): boolean => status === "running" || status === "cancelling";
