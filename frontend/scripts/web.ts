import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer as createViteServer } from "vite";
import type { ViteDevServer } from "vite";
import { runKernelHost } from "../../src/host/main.js";
import type { KernelHostOptions, KernelHttpSurface } from "../../src/host/main.js";
import { createHttpHost } from "../../src/http/server.js";
import { resolveHostLaunchConfig } from "../electron/host/launch.js";
import { openLocalBrowser } from "./web/browser.js";
import { localWebRequest } from "./web/request.js";

async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    port: { type: "string" }, "no-open": { type: "boolean" }, help: { type: "boolean", short: "h" },
  } });
  if (values.help) {
    console.log("pnpm web [--port <端口>] [--no-open]");
    return;
  }
  const configuredPort = values.port ?? process.env.NAVO_WEB_PORT;
  const rawPort = configuredPort ?? "5173";
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || port > 65535) throw new Error("Web 端口必须是 0–65535 的整数。");
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { cwd, env } = resolveHostLaunchConfig({ appPath: root });
  process.chdir(cwd);
  const shutdown = new AbortController();
  const stop = (): void => shutdown.abort();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    const run = env.NAVO_HOST_MODE === "mock" ? (await import("../../scripts/host/mock.js")).runMockHost : runKernelHost;
    await run({
      httpOnly: true,
      env,
      signal: shutdown.signal,
      startHttp: (ctx, router) => serveWeb(ctx, router, { root, port, useFallback: configuredPort === undefined,
        open: !values["no-open"], signal: shutdown.signal, stop }),
    });
  } catch (error) {
    if (!shutdown.signal.aborted || error !== shutdown.signal.reason) throw error;
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}

type HostContext = Parameters<NonNullable<KernelHostOptions["startHttp"]>>[0];

async function serveWeb(ctx: HostContext, workspaceRouter: Parameters<NonNullable<KernelHostOptions["startHttp"]>>[1], options: {
  readonly root: string;
  readonly port: number;
  readonly useFallback: boolean;
  readonly open: boolean;
  readonly signal: AbortSignal;
  readonly stop: () => void;
}): Promise<KernelHttpSurface> {
  const token = randomBytes(32).toString("base64url");
  let vite: ViteDevServer | undefined;
  const host = createHttpHost(ctx, {
    workspaceRouter,
    authenticate: candidate => candidate === token ? "owner" : undefined,
    mayAccessProject: principal => principal === "owner",
    serverFactory: api => {
      const server = createServer((request, response) => {
        const address = server.address();
        localWebRequest(request, response, {
          port: address !== null && typeof address === "object" ? address.port : undefined,
          token, api, page: vite?.middlewares, shutdown: options.stop,
        });
      });
      return server;
    },
  });
  const close = async (): Promise<void> => {
    try {
      await vite?.close();
    } finally {
      await host.close();
    }
  };
  try {
    vite = await createViteServer({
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
    return {
      close,
      announce() {
        console.log(`Navo Web  ${url}`);
        if (options.open) openLocalBrowser(url);
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

void main().catch((error: unknown) => {
  console.error(`[navo-web] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
