import type { HttpNode, NodeRunSnapshot, RunEvent } from "../../../../rpc/http.js";
import type { ProjectDetailV1, ProjectListV1 } from "../../../../rpc/project.js";
import type { HttpHostConnection } from "../../../shared/http.js";

export class HttpNodeApi {
  constructor(
    private readonly connection?: HttpHostConnection,
    private readonly fetcher: typeof fetch = (input, init) => globalThis.fetch(input, init),
  ) {}

  projects(signal?: AbortSignal) {
    return this.json<ProjectListV1>("/projects", {}, signal);
  }

  project(projectId: string, signal?: AbortSignal) {
    return this.json<ProjectDetailV1>(`/projects/${encodeURIComponent(projectId)}`, {}, signal);
  }

  node(projectId: string, nodeId: string, signal?: AbortSignal) {
    return this.json<HttpNode>(nodePath(projectId, nodeId), {}, signal);
  }

  submit(projectId: string, nodeId: string, requestId: string, text: string) {
    return this.json<{ runId: string }>(`${nodePath(projectId, nodeId)}/runs`, {
      method: "POST", body: JSON.stringify({ requestId, text }),
    });
  }

  run(runId: string, signal?: AbortSignal) {
    return this.json<NodeRunSnapshot>(runPath(runId), {}, signal);
  }

  cancel(runId: string) {
    return this.json<NodeRunSnapshot>(`${runPath(runId)}/cancel`, { method: "POST" });
  }

  async follow(runId: string, after: number, signal: AbortSignal, receive: (event: RunEvent) => void) {
    const response = await this.request(`${runPath(runId)}/events`, {
      headers: { "Last-Event-ID": String(after) }, signal,
    });
    if (response.status === 409) return "resync";
    await requireSuccess(response);
    if (response.body === null || !response.headers.get("content-type")?.startsWith("text/event-stream")) {
      throw new Error("服务未返回运行事件流。");
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      while (!signal.aborted) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          if (frame.startsWith("event: resync\n")) return "resync";
          const data = frame.split("\n").find(line => line.startsWith("data: "));
          if (data !== undefined) receive(JSON.parse(data.slice(6)) as RunEvent);
          boundary = buffer.indexOf("\n\n");
        }
      }
      return "closed";
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }

  private async json<T>(path: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
    const response = await this.request(path, { ...init, ...(signal === undefined ? {} : { signal }) });
    await requireSuccess(response);
    return response.json() as Promise<T>;
  }

  private request(path: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.connection !== undefined) headers.set("Authorization", `Bearer ${this.connection.token}`);
    if (init.body !== undefined) headers.set("Content-Type", "application/json");
    return this.fetcher(`${this.connection?.origin ?? ""}/api/v1${path}`, { ...init, headers, redirect: "error" });
  }
}

function nodePath(projectId: string, nodeId: string) {
  return `/projects/${encodeURIComponent(projectId)}/nodes/${encodeURIComponent(nodeId)}`;
}

function runPath(runId: string) {
  return `/runs/${encodeURIComponent(runId)}`;
}

async function requireSuccess(response: Response): Promise<void> {
  if (response.ok) return;
  const body = await response.json().catch(() => null) as { message?: string } | null;
  throw new HttpNodeApiError(response.status, body?.message ?? `HTTP ${response.status}`);
}

export class HttpNodeApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "操作失败。";
}
