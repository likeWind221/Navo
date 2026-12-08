import { Context } from "./lifecycle.js";

import type { ModelBinding } from "./Agent/providers.js";
import { AgentRuntime } from "./Agent/index.js";
import type { AgentRuntimeLimits, TurnModelConfig } from "./Agent/types.js";
import type { SessionId } from "./brand/index.js";
import { CompactCommand } from "./command/compact.js";
import { SessionContextResolver } from "./command/context.js";
import { CommandService } from "./command/index.js";
import { LLMService } from "./llm/index.js";
import { MailboxStore } from "./mailbox/index.js";
import type { NodeSessionServiceConfig } from "./node/session.js";
import { NodeStore } from "./node/index.js";
import { NodeSessionService } from "./node/session.js";
import { resolveAgentBinding } from "./project/binding.js";
import { ProjectRuntime } from "./project/index.js";
import { AutoRunService } from "./project/autorun.js";
import { MainSessionService } from "./project/session.js";
import { ResourcePlugin, startResourceWorkers, type ResourcePluginConfig } from "./resource/plugin.js";
import { SessionStore } from "./session/index.js";
import { OrdinarySessionDirectory } from "./session/directory.js";
import { StorageService } from "./storage/index.js";
import type { StorageConfig } from "./storage/index.js";
import { ProjectStore } from "./project/store.js";
import { RoadmapStore } from "./roadmap/index.js";
import { FileError } from "./tools/builtins/file/errors.js";
import { createFileEnvironment } from "./tools/builtins/file/path.js";
import type { FileEnvironment } from "./tools/builtins/file/path.js";
import { ReadMailboxTool } from "./tools/builtins/mailbox/read.js";
import { SendToMainTool } from "./tools/builtins/mailbox/send.js";
import { SubmitCompletionTool } from "./tools/builtins/node/submit.js";
import { SubmitReviewTool } from "./tools/builtins/project/review.js";
import { ReadNodeTurnTool } from "./tools/builtins/project/turnlog.js";
import { ReviewService } from "./project/review.js";
import { SetProjectGoalTool } from "./tools/builtins/project/goal.js";
import { RoadmapToolsPlugin } from "./tools/builtins/roadmap/plugin.js";
import { ResourceToolsPlugin } from "./tools/builtins/resource/plugin.js";
import type { ToolsPluginConfig } from "./tools/plugin.js";
import { ToolsPlugin } from "./tools/plugin.js";
import { WorkspaceError } from "./workspace/errors.js";
import { ProjectWorkspaceStore } from "./workspace/index.js";

export interface NavoAppConfig extends ResourcePluginConfig {
  readonly storage: StorageConfig;
  readonly runtime?: Partial<AgentRuntimeLimits>;
  readonly tools?: ToolsPluginConfig;
  readonly node: { readonly session: NodeSessionServiceConfig };
  readonly models?: readonly ModelBinding[];
  readonly agent?: {
    readonly model: TurnModelConfig;
    readonly systemPrompt?: string;
    readonly toolNames?: readonly string[];
  };
}

async function assembleApp(
  ctx: Context,
  config: NavoAppConfig,
): Promise<void> {
  ctx.storage = new StorageService(ctx, config.storage);
  ctx.projects = new ProjectStore(ctx);
  ctx.nodes = new NodeStore(ctx);
  ctx.sessions = new SessionStore(ctx, {
    persistence: true,
    resolveProjectId: sessionId => resolveAgentBinding(ctx, sessionId)?.projectId ?? null,
  });
  ctx.llm = new LLMService();
  for (const { provider, adapter } of config.models ?? []) ctx.own(ctx.llm.registerAdapter(provider, adapter));
  ctx.projectWorkspaces = new ProjectWorkspaceStore(ctx);
  await ToolsPlugin(ctx, projectAwareToolsConfig(config.tools, async sessionId => {
    const binding = resolveAgentBinding(ctx, sessionId);
    if (binding === undefined) return undefined;
    let workspace;
    try {
      workspace = await ctx.projectWorkspaces.require(binding.projectId);
    } catch (error: unknown) {
      if (error instanceof WorkspaceError) throw new FileError("path-not-allowed", error.message);
      throw error;
    }
    return createFileEnvironment(workspace.root, workspace.root, [workspace.navoRoot]);
  }));
  ctx.agentRuntime = new AgentRuntime(ctx, config.runtime);
  ctx.commands = new CommandService(ctx);
  ctx.nodeSessions = new NodeSessionService(ctx, config.node.session);
  ctx.sessionDirectory = new OrdinarySessionDirectory(ctx);
  ctx.mailbox = new MailboxStore(ctx);
  await ResourcePlugin(ctx, config);
  ResourceToolsPlugin(ctx);
  SendToMainTool(ctx);
  SubmitCompletionTool(ctx);
  ReadMailboxTool(ctx);
  ctx.reviews = new ReviewService(ctx);
  SubmitReviewTool(ctx);
  ReadNodeTurnTool(ctx);
  ctx.mainSessions = new MainSessionService(ctx, {
    model: config.node.session.model,
    allowFileTools: config.tools?.file !== undefined,
  });
  ctx.sessionContexts = new SessionContextResolver(ctx, config.agent === undefined ? {} : { agent: config.agent });
  new CompactCommand(ctx);
  ctx.roadmaps = new RoadmapStore(ctx);
  ctx.projectRuntime = new ProjectRuntime(ctx);
  ctx.autoRun = new AutoRunService(ctx);
  RoadmapToolsPlugin(ctx);
  SetProjectGoalTool(ctx);
}

export async function createApp(
  config: NavoAppConfig,
): Promise<Context> {
  const ctx = new Context();
  try {
    await assembleApp(ctx, config);
    startResourceWorkers(ctx);
    return ctx;
  } catch (error: unknown) {
    await ctx.close();
    throw error;
  }
}

function projectAwareToolsConfig(
  config: ToolsPluginConfig | undefined,
  resolveProjectFileEnvironment: (
    sessionId: SessionId,
  ) => Promise<FileEnvironment | undefined>,
): ToolsPluginConfig | undefined {
  const file = config?.file;
  if (file === undefined) return config;

  return {
    ...config,
    file: {
      ...file,
      async resolveFileEnvironment(sessionId) {
        const projectEnvironment = await resolveProjectFileEnvironment(sessionId);
        return projectEnvironment ?? file.resolveFileEnvironment(sessionId);
      },
    },
  };
}
