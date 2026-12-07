import { pathToFileURL } from "node:url";
import { DeepSeekAdapter } from "../llm/adapters/deepseek.js";
import { agentTurnMethod, agentTurnV2Method, sessionCommandMethod, StreamRpcRouter, StreamRpcServer } from "../../rpc/index.js";
import { createApp } from "../app.js";
import { QwenChatCompletionsAdapter } from "../llm/adapters/qwen.js";
import { OpenAIAdapter } from "../llm/adapters/openai.js";
import { ChatGPTAuth } from "../llm/auth/chatgpt.js";
import { createFileEnvironment } from "../tools/builtins/file/path.js";
import { ExaSearchAdapter } from "../tools/builtins/search/adapters/exa.js";
import type { ToolsPluginConfig } from "../tools/plugin.js";
import { createSessionCommandHandler } from "./command.js";
import { registerProjectMethods } from "./project.js";
import { registerResourceMethods } from "./resource.js";
import { registerSessionMethods } from "./session.js";
import { resolveKernelHostConfig } from "./config.js";
import type { KernelHostConfig, KernelHostGraphAdapterConfig } from "./config.js";
import { StdioRpcServerTransport } from "./stdio.js";
import { createAgentTurnHandler } from "./turn.js";
import { createAgentTurnV2Handler } from "./turn/v2.js";
import { acquireHostLock } from "./lock.js";
import { createEmbeddingProvider } from "../embedding/provider.js";
import { startConfiguredHttpHost } from "../http/launch.js";

export interface KernelHostOptions {
  readonly httpOnly?: boolean;
  readonly signal?: AbortSignal;
  readonly env?: NodeJS.ProcessEnv;
  readonly startHttp?: (ctx: Awaited<ReturnType<typeof createApp>>, router: StreamRpcRouter) => Promise<KernelHttpSurface>;
}

export interface KernelHttpSurface {
  close(): Promise<void>;
  announce?(): void;
}

export async function runKernelHost(options: KernelHostOptions = {}): Promise<void> {
  const release = await acquireHostLock();
  try {
    await serveKernelHost(options);
  } finally {
    await release();
  }
}

async function serveKernelHost(options: KernelHostOptions): Promise<void> {
  const env = options.env ?? process.env;
  const config = resolveKernelHostConfig(env);
  const mainAdapter = createMainAdapter(config);
  const graphAdapter = config.graph === undefined ? undefined : createGraphAdapter(config.graph.adapter, config, mainAdapter);
  const fileEnvironment = config.file === undefined
    ? undefined
    : await createFileEnvironment(config.file.cwd);
  const tools: ToolsPluginConfig = {
    ...(config.mcp === undefined ? {} : { mcp: config.mcp }),
    ...(config.search === undefined
      ? {}
      : { search: { adapter: new ExaSearchAdapter(config.search) } }),
    ...(config.file === undefined || fileEnvironment === undefined
      ? {}
      : {
          file: {
            resolveFileEnvironment: () => fileEnvironment,
            shell: { jobDir: config.file.shellJobDir },
          },
        }),
  };
  const ctx = await createApp({
    storage: config.storage,
    node: { session: { model: config.agent.model } },
    agent: config.agent,
    ...(config.embedding === undefined ? {} : { embedding: createEmbeddingProvider(config.embedding) }),
    ...(config.search === undefined && fileEnvironment === undefined && config.mcp === undefined
      ? {}
      : { tools }),
    ...(config.graph === undefined ? {} : { graph: config.graph }),
  });
  const unregisterMain = ctx.llm.registerAdapter(config.provider, mainAdapter.adapter);
  const unregisterGraph = graphAdapter === undefined ? undefined
    : ctx.llm.registerAdapter(config.graph!.model.provider, graphAdapter.adapter);
  const router = createHostRouter(ctx, config);
  const transport = options.httpOnly ? undefined : new StdioRpcServerTransport(process.stdin, process.stdout);
  const stdio = transport === undefined ? undefined : new StreamRpcServer(transport, router);
  const lifetime = Promise.withResolvers<void>();
  const stop = (): void => {
    lifetime.resolve();
    void stdio?.dispose();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  options.signal?.addEventListener("abort", stop, { once: true });
  if (options.signal?.aborted) stop();
  let http: KernelHttpSurface | undefined;
  try {
    if (options.signal?.aborted) return;
    http = await (options.startHttp?.(ctx, router) ?? startConfiguredHttpHost(ctx, options.httpOnly
      ? { ...env, NAVO_HTTP_PORT: env.NAVO_HTTP_PORT ?? "3340" } : env));
    if (options.signal?.aborted) return;
    process.stderr.write("[kernel-host] ready\n");
    http?.announce?.();
    await (stdio === undefined ? lifetime.promise : stdio.serve());
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    options.signal?.removeEventListener("abort", stop);
    try {
      await http?.close();
    } finally {
      await ctx.resourceGraph.stop();
      unregisterGraph?.();
      unregisterMain();
      await ctx.fiber.dispose();
      await transport?.close();
    }
  }
}

function createHostRouter(ctx: Awaited<ReturnType<typeof createApp>>, config: KernelHostConfig): StreamRpcRouter {
  const router = new StreamRpcRouter();
  router.register(agentTurnMethod, createAgentTurnHandler(ctx, config.agent));
  router.register(agentTurnV2Method, createAgentTurnV2Handler(ctx, config.agent));
  router.register(sessionCommandMethod, createSessionCommandHandler(ctx));
  registerProjectMethods(router, ctx);
  registerResourceMethods(router, ctx);
  registerSessionMethods(router, ctx);
  return router;
}

interface AdapterHandle {
  readonly adapter: QwenChatCompletionsAdapter | OpenAIAdapter | DeepSeekAdapter;
  readonly auth?: ChatGPTAuth;
}

function createMainAdapter(config: KernelHostConfig): AdapterHandle {
  if (config.provider === "deepseek") return { adapter: new DeepSeekAdapter(config.adapter) };
  if (config.provider === "qwen") return { adapter: new QwenChatCompletionsAdapter(config.adapter) };
  const auth = new ChatGPTAuth({ home: config.adapter.home,
    openBrowser: async () => { throw new Error("Run pnpm chatgpt login before using the Host."); } });
  return { auth, adapter: new OpenAIAdapter({ auth,
    ...(config.adapter.accountId === undefined ? {} : { accountId: config.adapter.accountId }),
  }) };
}

function createGraphAdapter(
  graph: KernelHostGraphAdapterConfig,
  config: KernelHostConfig,
  main: AdapterHandle,
): AdapterHandle {
  if (graph.provider === "deepseek") return { adapter: new DeepSeekAdapter(graph) };
  if (graph.provider === "qwen") {
    if (config.provider === "qwen" && sameQwenConnection(config.adapter, graph)) return main;
    return { adapter: new QwenChatCompletionsAdapter(graph) };
  }
  if (config.provider === "openai" && graph.home === config.adapter.home
    && graph.accountId === config.adapter.accountId && main.auth !== undefined) return main;
  const auth = new ChatGPTAuth({ home: graph.home,
    openBrowser: async () => { throw new Error("Run pnpm chatgpt login before using the Host."); } });
  return { auth, adapter: new OpenAIAdapter({ auth,
    ...(graph.accountId === undefined ? {} : { accountId: graph.accountId }),
  }) };
}

function sameQwenConnection(
  main: Extract<KernelHostConfig, { provider: "qwen" }>['adapter'],
  graph: Extract<KernelHostGraphAdapterConfig, { provider: "qwen" }>,
): boolean {
  return normalizeUrl(main.baseUrl) === normalizeUrl(graph.baseUrl)
    && main.apiKey === graph.apiKey && main.enableThinking === graph.enableThinking;
}

function normalizeUrl(value: string): string {
  return new URL(value).href.replace(/\/$/, "");
}

if (isDirectExecution(import.meta.url)) {
  void runKernelHost({ httpOnly: process.argv.includes("--http-only") }).catch((error: unknown) => {
    process.stderr.write(`[kernel-host] fatal: ${safeErrorMessage(error)}\n`);
    process.exitCode = 1;
  });
}

export function isDirectExecution(moduleUrl: string): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  const candidate = pathToFileURL(entry).href;
  return process.platform === "win32" ? moduleUrl.toLowerCase() === candidate.toLowerCase()
    : moduleUrl === candidate;
}

function safeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown Host failure";
}
