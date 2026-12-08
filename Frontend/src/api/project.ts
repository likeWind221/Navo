import type { AgentTurnV2Event } from "../../../Discover/shared/http/content.js";
import type { HttpNode, NodeRunSnapshot, RunEvent } from "../../../Discover/shared/http/run.js";
import type { AutoRunSnapshotV1, NodeV1, ProjectDetailV1, ProjectFollowV1, ProjectListV1, ProjectSummaryV1, ProjectTurnInput } from "../../../Discover/shared/http/project.js";
import type { ProjectSessionRecoveryV1 } from "../../../Discover/shared/http/project/session.js";
import type { ActiveNodeRun, ProjectApi, ProjectEvent, ProjectFailure } from "../../shared/project.js";
import { isProjectFailureCode } from "../../shared/project.js";
import type { LocalPathPicker } from "../workspace/Paths.js";
import { terminalTurn } from "./agent.js";
import { HttpClient, HttpError, jsonBody, projectPath, requestFailure, result } from "../../../Discover/shared/http/client.js";
import { Operations, Updates } from "./operations.js";

type NodeTurnEvent = { readonly type: "turn"; readonly sequence: number; readonly event: AgentTurnV2Event };
type RunSnapshot = NodeRunSnapshot & { readonly requestId?: string; readonly text?: string };
export function createProjectApi(http: HttpClient, pick: LocalPathPicker): ProjectApi {
  const operations = new Operations();
  const updates = new Updates<ProjectEvent>();
  const activeRuns = new Map<string, string>();
  const call = <T,>(path: string, request?: RequestInit) => result(http.json<T>(path, request), projectFailure);
  return {
    list: () => call<ProjectListV1>("/projects"),
    create: input => call<ProjectSummaryV1>("/projects", jsonBody(input)),
    get: input => call<ProjectDetailV1>(projectPath(input.projectId)),
    getSessions: input => call<ProjectSessionRecoveryV1>(projectPath(input.projectId) + "/session-recovery"),
    review: input => call<NodeV1>(nodePath(input.projectId, input.nodeId) + "/review", jsonBody(input)),
    autoRunStart: input => call<AutoRunSnapshotV1>(projectPath(input.projectId) + "/autorun/start", { method: "POST" }),
    autoRunPause: input => call<AutoRunSnapshotV1>(projectPath(input.projectId) + "/autorun/pause", { method: "POST" }),
    autoRunResume: input => call<AutoRunSnapshotV1>(projectPath(input.projectId) + "/autorun/resume", { method: "POST" }),
    autoRunGet: input => call<AutoRunSnapshotV1 | null>(projectPath(input.projectId) + "/autorun"),
    async chooseWorkspace() { return { type: "ok", value: (await pick("workspace"))[0] ?? null }; },
    async startTurn(input) {
      if (input.target.kind === "node") {
        const reply = await call<{ runId: string }>(nodePath(input.projectId, input.target.nodeId) + "/runs",
          jsonBody({ requestId: input.requestId, text: input.text }));
        if (reply.type === "failed") return reply;
        const subscriptionId = observeNode(input.projectId, { ...reply.value, requestId: input.requestId, text: input.text });
        return { type: "ok", value: { subscriptionId } };
      }
      if (!operations.start(input.requestId, signal => turn(input, signal))) {
        return { type: "failed", failure: { code: "turn-active", message: "项目回合已经在运行。" } };
      }
      return { type: "ok", value: { subscriptionId: input.requestId } };
    },
    async cancel(id) {
      const runId = activeRuns.get(id);
      if (runId === undefined) {
        operations.cancel(id);
        return { type: "ok", value: null };
      }
      return result(http.json<NodeRunSnapshot>(runPath(runId) + "/cancel", { method: "POST" }).then(() => null), projectFailure);
    },
    async startFollow({ projectId }) {
      const subscriptionId = crypto.randomUUID();
      operations.start(subscriptionId, signal => observe(projectId, subscriptionId, signal));
      return { type: "ok", value: { subscriptionId } };
    },
    onEvent: updates.subscribe,
    async activeNode(projectId, nodeId) {
      const node = await http.json<HttpNode>(nodePath(projectId, nodeId));
      if (node.runId === null) return null;
      const run = await http.json<RunSnapshot>(runPath(node.runId) + "?detail=turn");
      if ((run.status !== "running" && run.status !== "cancelling") || run.requestId === undefined || run.text === undefined) return null;
      return { runId: run.runId, requestId: run.requestId, text: run.text };
    },
    observeNode,
    detach: id => operations.cancel(id),
  };

  function observeNode(projectId: string, run: ActiveNodeRun): string {
    const id = crypto.randomUUID();
    activeRuns.set(id, run.runId);
    operations.start(id, signal => observeRun(projectId, id, run, signal));
    return id;
  }

  async function observeRun(projectId: string, operationId: string, run: ActiveNodeRun, signal: AbortSignal): Promise<void> {
    let cursor = 0;
    let turnId: string | undefined;
    let sessionId: string | undefined;
    let retries = 0;
    try {
      while (!signal.aborted) {
        let resync = false;
        try {
          for await (const { event, data } of http.events<RunEvent | NodeTurnEvent>(runPath(run.runId) + "/events?detail=turn",
            { signal, headers: { "Last-Event-ID": String(cursor) } })) {
            if (event === "resync") { resync = true; break; }
            if (data.sequence <= cursor) continue;
            cursor = data.sequence;
            retries = 0;
            if (data.type !== "turn" || data.event.requestId !== run.requestId) continue;
            turnId = data.event.turnId;
            sessionId = data.event.sessionId;
            updates.publish({ type: "turn-event", operationId, projectId, event: data.event });
            if (terminalTurn(data.event)) return;
          }
        } catch (error) {
          if (signal.aborted) return;
          if (error instanceof HttpError && error.status === 409) resync = true;
          else if (error instanceof TypeError && retries < 4) {
            retries += 1;
            await new Promise<void>(resolve => setTimeout(resolve, retries * 250));
            continue;
          } else throw error;
        }
        const snapshot = await http.json<RunSnapshot>(runPath(run.runId), { signal });
        if (resync) cursor = Math.max(cursor, snapshot.sequence);
        if (snapshot.sequence > cursor || snapshot.status === "running" || snapshot.status === "cancelling") {
          if (!resync && snapshot.sequence === cursor) await new Promise<void>(resolve => setTimeout(resolve, 250));
          continue;
        }
        if (snapshot.status === "cancelled" && turnId !== undefined && sessionId !== undefined) {
          updates.publish({ type: "turn-event", operationId, projectId,
            event: { type: "turn-cancelled", sessionId, requestId: run.requestId, turnId } });
        } else {
          updates.publish({ type: "turn-error", operationId, projectId, failure: {
            code: snapshot.status === "cancelled" ? "cancelled" : "runtime-unavailable",
            message: snapshot.failure ?? "运行已结束，请查看已保存的节点历史。",
          } });
        }
        return;
      }
    } catch (error) {
      if (!signal.aborted) updates.publish({ type: "turn-error", operationId, projectId, failure: projectFailure(error) });
    } finally {
      activeRuns.delete(operationId);
    }
  }

  async function turn(input: ProjectTurnInput, signal: AbortSignal): Promise<void> {
    const operationId = input.requestId;
    const { projectId, target } = input;
    const path = target.kind === "review"
      ? nodePath(projectId, target.nodeId) + "/review-turns" : projectPath(projectId) + "/main/turns";
    let latest: AgentTurnV2Event | undefined;
    try {
      for await (const { data: event } of http.events<AgentTurnV2Event>(path, jsonBody(input, "POST", signal))) {
        if (event.requestId !== input.requestId) continue;
        latest = event;
        updates.publish({ type: "turn-event", operationId, projectId, event });
        if (terminalTurn(event)) return;
      }
      throw new Error("Project turn stream closed.");
    } catch (error) {
      if (signal.aborted && latest !== undefined) {
        updates.publish({ type: "turn-event", operationId, projectId, event: { type: "turn-cancelled", requestId: latest.requestId,
          sessionId: latest.sessionId, turnId: latest.turnId } });
      } else {
        const failure = signal.aborted ? { code: "cancelled" as const, message: "项目回合已停止。" } : projectFailure(error);
        updates.publish({ type: "turn-error", operationId, projectId, failure });
      }
    }
  }

  async function observe(projectId: string, operationId: string, signal: AbortSignal): Promise<void> {
    try {
      for await (const { data: snapshot } of http.events<ProjectFollowV1>(projectPath(projectId) + "/events", { signal })) {
        if (snapshot.detail.project.projectId === projectId) updates.publish({ type: "follow-snapshot", operationId, projectId, snapshot });
      }
      throw new Error("Project event stream closed.");
    } catch (error) {
      if (!signal.aborted) updates.publish({ type: "follow-error", operationId, projectId, failure: projectFailure(error) });
    }
  }
}

function projectFailure(error: unknown): ProjectFailure {
  const { code, message } = requestFailure(error);
  const type = isProjectFailureCode(code) || code === "cancelled" || code === "host-unavailable" || code === "invalid-output"
    ? code : code === "node-unavailable" || code === "request-conflict" ? "invalid-state" : "internal";
  return { code: type, message };
}

function nodePath(projectId: string, nodeId: string): string {
  return projectPath(projectId) + "/nodes/" + encodeURIComponent(nodeId);
}

function runPath(runId: string): string {
  return "/runs/" + encodeURIComponent(runId);
}
