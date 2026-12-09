import { timingSafeEqual } from "node:crypto";
import type { Context } from "./lifecycle.js";
import Fastify from "fastify";
import type { FastifyRequest, FastifyServerFactory } from "fastify";
import { createExampleFeed } from "./feed/example.js";
import type { FeedService } from "./feed/index.js";
import { registerFeedRoutes } from "./host/http/feed/routes.js";
import { registerProjectRoutes } from "./host/http/project/routes.js";
import { registerRunRoutes } from "./host/http/project/run.js";
import type { KernelHostConfig } from "./host/config.js";
import { registerResourceRoutes } from "./host/http/resource/routes.js";
import { registerSessionRoutes } from "./host/http/session/routes.js";
import { HttpFailure, httpFailure } from "./host/http/transport.js";

export interface HttpHostOptions {
  readonly authenticate: (token: string) => string | undefined;
  readonly mayAccessProject: (principal: string, projectId: string) => boolean;
  readonly origin?: string;
  readonly serverFactory?: FastifyServerFactory;
  readonly agent?: KernelHostConfig["agent"];
  readonly stop?: () => void;
  readonly localWorkspace?: boolean;
  readonly feed?: FeedService;
}

const prefix = "/api/v1";
const denied = () => new HttpFailure(403, "forbidden", "Project access denied.");

export function createHttpHost(ctx: Context, options: HttpHostOptions) {
  const server = Fastify(options.serverFactory === undefined ? {} : { serverFactory: options.serverFactory });
  const shutdown = new AbortController();

  server.addHook("preClose", async () => { shutdown.abort(); });
  server.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (options.origin !== undefined && request.headers.origin === options.origin) {
      reply.header("Access-Control-Allow-Origin", options.origin);
      reply.header("Vary", "Origin");
    }
  });
  server.options(`${prefix}/*`, async (request, reply) => {
    if (options.origin === undefined || request.headers.origin !== options.origin) throw denied();
    return reply.header("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
      .header("Access-Control-Allow-Headers", "Authorization, Content-Type, Last-Event-ID").code(204).send();
  });
  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof HttpFailure) {
      return reply.code(error.status).send({ code: error.code, message: error.message,
        ...(Object.keys(error.details).length === 0 ? {} : { details: error.details }) });
    }
    if (error instanceof Error && "statusCode" in error
      && typeof error.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ code: "invalid-request", message: "Invalid HTTP request." });
    }
    const failure = httpFailure(error);
    return reply.code(failure.status).send({ code: failure.code, message: failure.message,
      ...(Object.keys(failure.details).length === 0 ? {} : { details: failure.details }) });
  });

  function principal(request: FastifyRequest): string {
    const header = request.headers.authorization;
    const token = header?.match(/^Bearer ([^\s]+)$/i)?.[1];
    const identity = token === undefined ? undefined : options.authenticate(token);
    if (identity === undefined) throw new HttpFailure(401, "unauthenticated", "A valid bearer token is required.");
    return identity;
  }

  function access(identity: string, projectId: string): void {
    if (!options.mayAccessProject(identity, projectId)) throw denied();
  }

  server.get("/health", () => ({ status: "ok" }));

  const stop = options.stop;
  if (stop !== undefined) {
    server.post(`${prefix}/local/shutdown`, (request, reply) => {
      principal(request);
      reply.raw.once("finish", stop);
      return reply.code(204).send();
    });
  }

  const transport = { server, principal, access, shutdown: shutdown.signal, localWorkspace: options.localWorkspace ?? false };
  registerFeedRoutes(options.feed ?? createExampleFeed(), transport);
  registerProjectRoutes(ctx, transport);
  registerRunRoutes(ctx, transport);
  registerResourceRoutes(ctx, transport);
  if (options.agent !== undefined) registerSessionRoutes(ctx, transport, options.agent);
  return server;
}

export async function startConfiguredHttpHost(
  ctx: Context, env: NodeJS.ProcessEnv, agent: KernelHostConfig["agent"], stop: () => void,
) {
  const configuredPort = env.NAVO_HTTP_PORT ?? "3340";
  const token = env.NAVO_HTTP_TOKEN;
  const port = Number(configuredPort);
  if (!/^\d+$/.test(configuredPort) || !Number.isInteger(port) || port < 0 || port > 65_535) {
    throw new Error("NAVO_HTTP_PORT must be a valid port number.");
  }
  if (token === undefined || !/^[-_A-Za-z0-9]{32,256}$/.test(token)) {
    throw new Error("NAVO_HTTP_TOKEN must contain 32–256 URL-safe characters.");
  }
  const secret = Buffer.from(token);
  const origin = env.NAVO_HTTP_ORIGIN;
  const host = createHttpHost(ctx, {
    authenticate(candidate) {
      const bytes = Buffer.from(candidate);
      return bytes.length === secret.length && timingSafeEqual(bytes, secret) ? "owner" : undefined;
    },
    mayAccessProject: principal => principal === "owner",
    agent, stop,
    ...(origin === undefined ? {} : { origin }),
  });
  try {
    const address = await host.listen({ host: "127.0.0.1", port });
    process.stderr.write(`[navo-http] ${address}\n`);
    return host;
  } catch (error) {
    await host.close();
    throw error;
  }
}
