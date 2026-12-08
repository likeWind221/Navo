import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Context } from "../../../src/lifecycle.js";
import { afterEach, expect } from "vitest";

import type { AgentTurnV2Event } from "../../../shared/http/content.js";
import type { NodeRunSnapshot, RunEvent } from "../../../shared/http/run.js";
import type {
  AutoRunSnapshotV1, NodeReviewInput, NodeV1, ProjectCreateInput, ProjectDetailV1, ProjectFollowV1, ProjectListV1,
  ProjectMailboxV1, ProjectResourcesV1, ProjectSummaryV1, ProjectTurnInput,
} from "../../../shared/http/project.js";
import type { AutoRunFollowEventV1 } from "../../../shared/http/project/autorun.js";
import type { ProjectSessionRecoveryV1 } from "../../../shared/http/project/session.js";
import { createApp } from "../../../src/app.js";
import { createNodeId, createProjectId } from "../../../src/brand/index.js";
import { createHttpHost } from "../../../src/server.js";
import { MockLLMAdapter } from "../../../src/Agent/adapters/mock.js";
import type { StorageConfig } from "../../../src/storage/index.js";
import { MEMORY_STORAGE } from "../../helpers/storage.js";

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

export async function host(
  entries: ConstructorParameters<typeof MockLLMAdapter>[0] = [],
  storage: StorageConfig = MEMORY_STORAGE,
) {
  const ctx = await createApp({ storage, node: { session: { model: { provider: "mock", model: "mock" } } } });
  const adapter = new MockLLMAdapter(entries);
  ctx.llm.registerAdapter("mock", adapter);
  const server = createHttpHost(ctx, {
    authenticate: token => token === "test-owner" ? "owner" : undefined,
    mayAccessProject: () => true,
    localWorkspace: true,
  });
  const base = await server.listen({ host: "127.0.0.1", port: 0 });
  const client = new ProjectClient(base);
  let closing: Promise<void> | undefined;
  const close = () => closing ??= (async () => {
    await server.close();
    await ctx.close();
  })();
  cleanups.push(close);
  return { ctx, client, adapter, close, server };
}

export async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "navo-host-project-"));
  cleanups.push(() => rm(root, { recursive: true, force: true }));
  return root;
}

function projectPath(projectId: string) {
  return `/api/v1/projects/${encodeURIComponent(projectId)}`;
}

function nodePath(projectId: string, nodeId: string) {
  return `${projectPath(projectId)}/nodes/${encodeURIComponent(nodeId)}`;
}

class ProjectClient {
  constructor(private readonly base: string) {}

  createProject(input: ProjectCreateInput) {
    return this.json<ProjectSummaryV1>("/api/v1/projects", "POST", input);
  }

  getProject(projectId: string) {
    return this.json<ProjectDetailV1>(projectPath(projectId));
  }

  projects() {
    return this.json<ProjectListV1>("/api/v1/projects");
  }

  mailbox(projectId: string, after: number | null, limit: number) {
    const query = new URLSearchParams({ limit: String(limit) });
    if (after !== null) query.set("afterSequence", String(after));
    return this.json<ProjectMailboxV1>(`${projectPath(projectId)}/mailbox?${query}`);
  }

  resources(projectId: string) {
    return this.json<ProjectResourcesV1>(`${projectPath(projectId)}/project-resources`);
  }

  recovery(projectId: string, signal?: AbortSignal) {
    return this.json<ProjectSessionRecoveryV1>(`${projectPath(projectId)}/session-recovery`, "GET", undefined, signal);
  }

  follow(projectId: string, signal?: AbortSignal) {
    return this.events<ProjectFollowV1>(`${projectPath(projectId)}/events`, { signal });
  }

  autorun(projectId: string, action?: "start" | "pause") {
    const path = `${projectPath(projectId)}/autorun`;
    return action === undefined
      ? this.json<AutoRunSnapshotV1 | null>(path)
      : this.json<AutoRunSnapshotV1>(`${path}/${action}`, "POST");
  }

  followAutoRun(projectId: string, signal?: AbortSignal) {
    return this.events<AutoRunFollowEventV1>(`${projectPath(projectId)}/autorun/events`, { signal });
  }

  turn(input: ProjectTurnInput, signal?: AbortSignal) {
    if (input.target.kind === "node") {
      throw new Error("Submit Node work through the persistent run endpoint.");
    }
    const path = input.target.kind === "main"
      ? `${projectPath(input.projectId)}/main/turns`
      : `${nodePath(input.projectId, input.target.nodeId)}/review-turns`;
    return this.events<AgentTurnV2Event>(path, { signal, body: input });
  }

  startNode(input: { projectId: string; nodeId: string; requestId: string; text: string }) {
    const { projectId, nodeId, requestId, text } = input;
    return this.json<{ runId: string }>(`${nodePath(projectId, nodeId)}/runs`, "POST", { requestId, text });
  }

  followRun(runId: string, signal?: AbortSignal) {
    return this.events<RunEvent>(`/api/v1/runs/${encodeURIComponent(runId)}/events?detail=turn`, { signal, after: 0 });
  }

  cancelRun(runId: string) {
    return this.json<NodeRunSnapshot>(`/api/v1/runs/${encodeURIComponent(runId)}/cancel`, "POST");
  }

  review(input: NodeReviewInput) {
    return this.json<NodeV1>(`${nodePath(input.projectId, input.nodeId)}/review`, "POST", input);
  }

  private async json<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
    return await (await this.request(path, { method, body, signal })).json() as T;
  }

  private async *events<T>(path: string, options: { signal: AbortSignal | undefined; body?: unknown; after?: number }) {
    const response = await this.request(path, { method: options.body === undefined ? "GET" : "POST", ...options });
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) return;
        buffer += chunk.value;
        let index = buffer.indexOf("\n\n");
        while (index !== -1) {
          const frame = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          const data = frame.split("\n").find(line => line.startsWith("data: "));
          if (data !== undefined) {
            const value = JSON.parse(data.slice(6));
            if (frame.startsWith("event: error\n")) throw value;
            yield value as T;
          }
          index = buffer.indexOf("\n\n");
        }
      }
    } finally {
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
  }

  private async request(path: string, options: { method: string; body?: unknown; signal: AbortSignal | undefined; after?: number }) {
    const headers = new Headers({ Authorization: "Bearer test-owner", Connection: "close" });
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    if (options.after !== undefined) headers.set("Last-Event-ID", String(options.after));
    const response = await fetch(`${this.base}${path}`, {
      method: options.method, headers,
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
    if (!response.ok) throw await response.json();
    return response;
  }
}

export function seedRoadmap(ctx: Context, projectId: string) {
  const id = createProjectId(projectId);
  const first = createNodeId("node-first");
  const second = createNodeId("node-second");
  ctx.roadmaps.create({
    definition: { projectId: id, nodes: [first, second], edges: [{ from: first, to: second }] },
    reason: "Human-approved plan",
    newNodes: [first, second].map((nodeId, index) => ({
      nodeId,
      input: {
        projectId: id,
        objective: {
          title: index === 0 ? "Collect" : "Analyze",
          description: "Do the work",
          acceptanceCriteria: ["Done"],
        },
      },
    })),
  });
  return { first, second };
}
