import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { createServer as createViteServer } from "vite";
import type { ViteDevServer } from "vite";
import { runKernelHost } from "../../src/host/main.js";
import type { KernelHostOptions, KernelHttpSurface } from "../../src/host/main.js";
import { createHttpHost } from "../../src/host/http/server.js";
import { resolveHostLaunchConfig, workspaceDiscoveryPath } from "./web/environment.js";
import { openLocalBrowser } from "./web/browser.js";
import { localWebRequest } from "./web/request.js";
import { serveStatic } from "./web/static.js";
import { findWorkspace, publishWorkspace, releaseWorkspace } from "./web/discovery.js";

async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    port: { type: "string" }, "no-open": { type: "boolean" }, built: { type: "boolean" }, help: { type: "boolean", short: "h" },
    reuse: { type: "boolean" },
  } });
  if (values.help) {
    console.log("pnpm web [--port <端口>] [--no-open] [--built]");
    return;
  }
  const configuredPort = values.port ?? process.env.NAVO_WEB_PORT;
  const rawPort = configuredPort ?? "5173";
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || port > 65535) throw new Error("Web 端口必须是 0–65535 的整数。");
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { cwd, env } = resolveHostLaunchConfig({ appPath: root });
  process.chdir(cwd);
  const mock = env.NAVO_HOST_MODE === "mock";
  const open = !values["no-open"];
  const discovery = !mock && (values.reuse || configuredPort === undefined) ? workspaceDiscoveryPath(env) : undefined;
  if (discovery !== undefined) {
    const existing = await findWorkspace(discovery);
    if (existing !== undefined) { announce(existing, open, true); return; }
  }
  const shutdown = new AbortController();
  const stop = (): void => shutdown.abort();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    const run = mock ? (await import("../../scripts/host/mock.js")).runMockHost : runKernelHost;
    await run({
      env,
      signal: shutdown.signal,
      startHttp: (ctx, agent) => serveWeb(ctx, agent, { root, port, useFallback: configuredPort === undefined,
        open, built: values.built === true, signal: shutdown.signal, stop, discovery,
        shutdownKey: mock ? null : env.NAVO_WEB_SHUTDOWN_KEY }),
    });
  } catch (error) {
    if (shutdown.signal.aborted && error === shutdown.signal.reason) return;
    if (discovery !== undefined && (error as NodeJS.ErrnoException).code === "host-already-running") {
      const deadline = Date.now() + 3_000;
      while (!shutdown.signal.aborted && Date.now() < deadline) {
        const existing = await findWorkspace(discovery);
        if (existing !== undefined) { announce(existing, open, true); return; }
        await delay(100);
      }
    }
    throw error;
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}

type HostContext = Parameters<NonNullable<KernelHostOptions["startHttp"]>>[0];

async function serveWeb(ctx: HostContext,
  agent: Parameters<NonNullable<KernelHostOptions["startHttp"]>>[1], options: {
  readonly root: string;
  readonly port: number;
  readonly useFallback: boolean;
  readonly open: boolean;
  readonly built: boolean;
  readonly signal: AbortSignal;
  readonly stop: () => void;
  readonly discovery: string | undefined;
  readonly shutdownKey: string | null | undefined;
}): Promise<KernelHttpSurface> {
  const token = randomBytes(32).toString("base64url");
  const instanceId = options.discovery === undefined ? undefined : randomBytes(16).toString("hex");
  let vite: ViteDevServer | undefined;
  const staticPage = options.built ? serveStatic(resolve(options.root, "out", "renderer")) : undefined;
  const host = createHttpHost(ctx, {
    agent,
    localWorkspace: true,
    authenticate: candidate => candidate === token ? "owner" : undefined,
    mayAccessProject: principal => principal === "owner",
    serverFactory: api => {
      const server = createServer((request, response) => {
        const address = server.address();
        localWebRequest(request, response, {
          port: address !== null && typeof address === "object" ? address.port : undefined,
          token, api, page: staticPage ?? vite?.middlewares, shutdown: options.stop, shutdownKey: options.shutdownKey, instanceId,
        });
      });
      return server;
    },
  });
  const close = async (): Promise<void> => {
    try {
      if (options.discovery !== undefined && instanceId !== undefined) await releaseWorkspace(options.discovery, instanceId);
    } finally {
      try {
        await vite?.close();
      } finally {
        await host.close();
      }
    }
  };
  try {
    if (!options.built) vite = await createViteServer({
      root: options.root,
      server: { middlewareMode: { server: host.server }, hmr: { server: host.server }, cors: false },
    });
    options.signal.throwIfAborted();
    const address = await host.listen({ host: "127.0.0.1", port: options.port }).catch((error: NodeJS.ErrnoException) => {
      if (!options.useFallback || error.code !== "EADDRINUSE") throw error;
      console.log(`默认端口 ${options.port} 已占用，正在选择其他可用端口。`);
      return host.listen({ host: "127.0.0.1", port: 0 });
    });
    options.signal.throwIfAborted();
    const url = `${address}/`;
    if (options.discovery !== undefined && instanceId !== undefined) {
      await publishWorkspace(options.discovery, { url, instanceId });
    }
    return {
      close,
      announce: () => announce(url, options.open, false),
    };
  } catch (error) {
    await close();
    throw error;
  }
}

function announce(url: string, open: boolean, reused: boolean): void {
  console.log(`Navo Web${reused ? " existing" : ""}  ${url}`);
  if (open) openLocalBrowser(url);
}

void main().catch((error: unknown) => {
  console.error(`[navo-web] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
