import { HttpClient, jsonBody, projectPath } from "../../../shared/http/client.js";
import type { AgentTurnInput } from "../../../shared/http/agent.js";
import type { SessionCommandInput } from "../../../shared/http/command.js";
import type { AgentTurnV2Event } from "../../../shared/http/content.js";
import type { RunEvent } from "../../../shared/http/run.js";
import type {
  NodeReviewInput, NodeV1, ProjectCreateInput, ProjectDetailV1, ProjectListV1, ProjectMailboxInput,
  ProjectMailboxV1, ProjectRefInput, ProjectResourcesV1, ProjectSummaryV1, ProjectTurnInput,
} from "../../../shared/http/project.js";
import type {
  OrdinarySessionCreateInputV1, OrdinarySessionEntryV1, OrdinarySessionListInputV1,
  OrdinarySessionListV1, OrdinarySessionMutationInputV1,
} from "../../../shared/http/session.js";
import type { CommandEvent } from "../../../shared/content.js";

export class ProcessHttpClient {
  private readonly api: HttpClient;

  constructor(private readonly url: string, private readonly token?: string, private readonly shutdownKey?: string) {
    this.api = new HttpClient((path, init) => fetch(new URL(String(path), url), {
      ...init,
      headers: {
        ...Object.fromEntries(new Headers(init?.headers)),
        Origin: new URL(url).origin,
        ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
      },
    }));
  }

  async dispose(): Promise<void> {
    const endpoint = new URL("/api/v1/local/shutdown", this.url);
    const reply = await fetch(endpoint, {
      method: "POST", signal: AbortSignal.timeout(5_000), headers: {
        Origin: endpoint.origin,
        ...(this.token === undefined ? {} : { Authorization: `Bearer ${this.token}` }),
        ...(this.shutdownKey === undefined ? {} : { "X-Navo-Workspace-Shutdown": this.shutdownKey }),
      },
    });
    if (!reply.ok) throw new Error(`HTTP Host shutdown failed with status ${reply.status}.`);
  }

  async *projectList(): AsyncGenerator<ProjectListV1> {
    yield await this.api.json("/projects");
  }

  async *projectCreate(input: ProjectCreateInput): AsyncGenerator<ProjectSummaryV1> {
    yield await this.api.json("/projects", jsonBody(input));
  }

  async *projectGet({ projectId }: ProjectRefInput): AsyncGenerator<ProjectDetailV1> {
    yield await this.api.json(projectPath(projectId));
  }

  async *projectMailbox({ projectId, afterSequence, limit }: ProjectMailboxInput): AsyncGenerator<ProjectMailboxV1> {
    const query = new URLSearchParams({ limit: String(limit) });
    if (afterSequence !== null) query.set("afterSequence", String(afterSequence));
    yield await this.api.json(`${projectPath(projectId)}/mailbox?${query}`);
  }

  async *projectResources({ projectId }: ProjectRefInput): AsyncGenerator<ProjectResourcesV1> {
    yield await this.api.json(`${projectPath(projectId)}/project-resources`);
  }

  async *projectNodeReview(input: NodeReviewInput): AsyncGenerator<NodeV1> {
    yield await this.api.json(`${projectPath(input.projectId)}/nodes/${encodeURIComponent(input.nodeId)}/review`, jsonBody(input));
  }

  async *projectTurn(input: ProjectTurnInput): AsyncGenerator<AgentTurnV2Event> {
    const project = projectPath(input.projectId);
    if (input.target.kind !== "node") {
      const destination = input.target.kind === "main" ? "main/turns"
        : `nodes/${encodeURIComponent(input.target.nodeId)}/review-turns`;
      yield* this.events(`${project}/${destination}`, jsonBody(input));
      return;
    }
    const node = encodeURIComponent(input.target.nodeId);
    const { runId } = await this.api.json<{ runId: string }>(`${project}/nodes/${node}/runs`,
      jsonBody({ text: input.text, requestId: input.requestId }));
    for await (const event of this.events<RunEvent>(`/runs/${encodeURIComponent(runId)}/events?detail=turn`, {
      headers: { "Last-Event-ID": "0" },
    })) {
      if (event.type === "turn") yield event.event;
    }
  }

  agentTurn(input: AgentTurnInput, options?: { signal: AbortSignal }): AsyncGenerator<AgentTurnV2Event> {
    return this.events(`/sessions/${encodeURIComponent(input.sessionId)}/turns`, jsonBody(input, "POST", options?.signal));
  }

  command(input: SessionCommandInput): AsyncGenerator<CommandEvent> {
    return this.events(`/sessions/${encodeURIComponent(input.sessionId)}/commands`, jsonBody(input));
  }

  async *sessionList({ query, limit, status, cursor }: OrdinarySessionListInputV1): AsyncGenerator<OrdinarySessionListV1> {
    const params = new URLSearchParams({ query, status, limit: String(limit) });
    if (cursor !== undefined && cursor !== null) params.set("cursor", JSON.stringify(cursor));
    yield await this.api.json(`/sessions?${params}`);
  }

  async *sessionCreate(input: OrdinarySessionCreateInputV1): AsyncGenerator<OrdinarySessionEntryV1> {
    yield await this.api.json("/sessions", jsonBody(input));
  }

  async *sessionMutation(action: "rename" | "archive" | "restore", input: OrdinarySessionMutationInputV1):
  AsyncGenerator<OrdinarySessionEntryV1> {
    yield await this.api.json(`/sessions/${encodeURIComponent(input.sessionId)}/${action}`, jsonBody(input));
  }

  private async *events<T>(path: string, init: RequestInit): AsyncGenerator<T> {
    try {
      for await (const event of this.api.events<T>(path, init)) yield event.data;
    } catch (error) {
      if (init.signal?.aborted) throw Object.assign(new Error("Request cancelled."), { code: "cancelled" });
      throw error;
    }
  }
}
