import { ContentProcessor } from "../../../src/resource/content.js";
import { ResourceGraph } from "../../../src/resource/graph.js";
import { IndexSearch } from "../../../src/resource/index/search.js";
import { ResourceRetrieval } from "../../../src/resource/retrieval.js";
import { Context } from "../../../src/lifecycle.js";
import { afterEach, expect, vi } from "vitest";

import { AgentRuntime } from "../../../src/Agent/index.js";
import type { AgentRuntimeLimits } from "../../../src/Agent/types.js";
import type { NodeId, ProjectId } from "../../../src/brand/index.js";
import { LLMService } from "../../../src/llm/index.js";
import { MockLLMAdapter } from "../../../src/Agent/adapters/mock.js";
import { MailboxStore } from "../../../src/mailbox/index.js";
import { NodeSessionService } from "../../../src/node/session.js";
import { NodeStore } from "../../../src/node/index.js";
import { ProjectRuntime } from "../../../src/project/index.js";
import { AutoRunService } from "../../../src/project/autorun.js";
import type { AutoRunServiceConfig } from "../../../src/project/autorun.js";
import { ProjectStore } from "../../../src/project/store.js";
import { ResourceService } from "../../../src/resource/index.js";
import { RoadmapStore } from "../../../src/roadmap/index.js";
import { SessionStore } from "../../../src/session/index.js";
import { MockFetchCore } from "../../../src/tools/builtins/fetch/mock.js";
import { FetchTool } from "../../../src/tools/builtins/fetch/tool.js";
import { SendToMainTool } from "../../../src/tools/builtins/mailbox/send.js";
import { ReviewService } from "../../../src/project/review.js";
import { SubmitReviewTool } from "../../../src/tools/builtins/project/review.js";
import { ReadNodeTurnTool } from "../../../src/tools/builtins/project/turnlog.js";
import { SubmitCompletionTool } from "../../../src/tools/builtins/node/submit.js";
import { ResourceToolsPlugin } from "../../../src/tools/builtins/resource/plugin.js";
import { MockSearchAdapter } from "../../../src/tools/builtins/search/adapters/mock.js";
import { SearchTool } from "../../../src/tools/builtins/search/tool.js";
import { ToolService } from "../../../src/tools/index.js";
import { ProjectWorkspaceStore } from "../../../src/workspace/index.js";

import { MainSessionService } from "../../../src/project/session.js";
import { ReadMailboxTool } from "../../../src/tools/builtins/mailbox/read.js";
import { SetProjectGoalTool } from "../../../src/tools/builtins/project/goal.js";
import { RoadmapToolsPlugin } from "../../../src/tools/builtins/roadmap/plugin.js";
import { memoryStorage } from "../../helpers/storage.js";

const contexts = new Set<Context>();

afterEach(async () => {
  await Promise.all([...contexts].map((ctx) => ctx.close()));
  contexts.clear();
});

export async function createKit(
  entries: ConstructorParameters<typeof MockLLMAdapter>[0],
  searchEntries: ConstructorParameters<typeof MockSearchAdapter>[0] = [],
  agentLimits: Partial<AgentRuntimeLimits> = {},
  autoRunConfig: AutoRunServiceConfig = {},
) {
  const ctx = new Context();
  contexts.add(ctx);

  ctx.sessions = new SessionStore(ctx);
  ctx.llm = new LLMService();
  ctx.tools = new ToolService(ctx);
  ctx.agentRuntime = new AgentRuntime(ctx, agentLimits);
  await memoryStorage(ctx);
  ctx.projects = new ProjectStore(ctx);
  ctx.nodes = new NodeStore(ctx);
  ctx.projectWorkspaces = new ProjectWorkspaceStore(ctx);
  ctx.resources = new ResourceService(ctx);
  ctx.content = new ContentProcessor(ctx);
  ctx.indexSearch = new IndexSearch(ctx);
  ctx.resourceGraph = new ResourceGraph(ctx);
  ctx.retrieval = new ResourceRetrieval(ctx);
  ctx.mailbox = new MailboxStore(ctx);
  ResourceToolsPlugin(ctx);
  SendToMainTool(ctx);
  SubmitCompletionTool(ctx);
  const searchAdapter = new MockSearchAdapter(searchEntries);
  SearchTool(ctx, { adapter: searchAdapter });
  FetchTool(ctx, { core: new MockFetchCore([]) });

  const adapter = new MockLLMAdapter(entries);
  ctx.llm.registerAdapter("mock", adapter);

  ctx.nodeSessions = new NodeSessionService(ctx, {
    model: { provider: "mock", model: "project-runtime-test" },
  });
  ctx.roadmaps = new RoadmapStore(ctx);
  ReadMailboxTool(ctx);
  ctx.reviews = new ReviewService(ctx);
  SubmitReviewTool(ctx);
  ReadNodeTurnTool(ctx);
  RoadmapToolsPlugin(ctx);
  SetProjectGoalTool(ctx);
  ctx.mainSessions = new MainSessionService(ctx, { model: { provider: "mock", model: "project-runtime-test" } });
  ctx.projectRuntime = new ProjectRuntime(ctx);
  ctx.autoRun = new AutoRunService(ctx, autoRunConfig);

  return { ctx, adapter, searchAdapter };
}

export function createActor(ctx: Context, kind: "main" | "node") {
  const project = ctx.projects.create({ name: "Project", goal: `${kind} recovery` });
  const nodeId = kind === "node" ? createWorkNode(ctx, project.id, "Work").node.id : undefined;
  if (nodeId !== undefined) addRoadmap(ctx, project.id, [nodeId]);
  const runtime = ctx.projectRuntime;
  return {
    project, nodeId,
    start: (signal?: AbortSignal) => nodeId === undefined
      ? runtime.startMain({ projectId: project.id, text: "Human start", ...(signal ? { signal } : {}) })
      : runtime.startNode({ projectId: project.id, nodeId, text: "Human start", ...(signal ? { signal } : {}) }),
    next: () => nodeId === undefined
      ? runtime.startMain({ projectId: project.id, text: "Human continue" })
      : runtime.continueNode({ projectId: project.id, nodeId, text: "Human continue" }),
    stop: () => nodeId === undefined ? runtime.stopMain(project.id) : runtime.stopNode(project.id, nodeId),
    canContinue: () => nodeId === undefined
      ? runtime.canStartMain(project.id) : runtime.canContinueNode(project.id, nodeId),
  };
}

export function createWorkNode(ctx: Context, projectId: ProjectId, title: string) {
  return ctx.nodes.create({
    projectId,
    objective: {
      title,
      description: `Execute ${title}`,
      acceptanceCriteria: [`${title} complete`],
    },
  });
}

export function addRoadmap(ctx: Context, projectId: ProjectId, nodeIds: readonly NodeId[]) {
  ctx.roadmaps.create({
    definition: {
      projectId,
      nodes: [...nodeIds],
      edges: [],
    },
    reason: "Human-approved plan",
  });
}

export async function flushUntil(condition: () => boolean): Promise<void> {
  await vi.waitFor(() => expect(condition()).toBe(true));
}
