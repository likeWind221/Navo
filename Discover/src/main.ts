import { pathToFileURL } from "node:url";
import { createApp } from "./app.js";
import { hostModels } from "./Agent/providers.js";
import { createFileEnvironment } from "./tools/builtins/file/path.js";
import { ExaSearchAdapter } from "./tools/builtins/search/adapters/exa.js";
import type { ToolsPluginConfig } from "./tools/plugin.js";
import { resolveKernelHostConfig } from "./host/config.js";
import type { KernelHostConfig } from "./host/config.js";
import { acquireHostLock } from "./host/lock.js";
import { createEmbeddingProvider } from "./embedding/index.js";
import { startConfiguredHttpHost } from "./server.js";

export interface KernelHostOptions {
  readonly signal?: AbortSignal;
  readonly env?: NodeJS.ProcessEnv;
  readonly startHttp?: (ctx: Awaited<ReturnType<typeof createApp>>, agent: KernelHostConfig["agent"]) => Promise<KernelHttpSurface>;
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
    models: hostModels(config),
    node: { session: { model: config.agent.model } },
    agent: config.agent,
    ...(config.embedding === undefined ? {} : { embedding: createEmbeddingProvider(config.embedding) }),
    ...(config.search === undefined && fileEnvironment === undefined && config.mcp === undefined
      ? {}
      : { tools }),
    ...(config.graph === undefined ? {} : { graph: config.graph }),
  });
  const lifetime = Promise.withResolvers<void>();
  const stop = (): void => lifetime.resolve();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  options.signal?.addEventListener("abort", stop, { once: true });
  if (options.signal?.aborted) stop();
  let http: KernelHttpSurface | undefined;
  try {
    if (options.signal?.aborted) return;
    http = await (options.startHttp?.(ctx, config.agent) ?? startConfiguredHttpHost(ctx, env, config.agent, stop));
    if (options.signal?.aborted) return;
    process.stderr.write("[kernel-host] ready\n");
    http?.announce?.();
    await lifetime.promise;
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    options.signal?.removeEventListener("abort", stop);
    try {
      await http?.close();
    } finally {
      await ctx.close();
    }
  }
}

if (isDirectExecution(import.meta.url)) {
  void runKernelHost().catch((error: unknown) => {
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
