import { Readable } from "node:stream";
import type { Context } from "cordis";
import Fastify from "fastify";
import type { FastifyRequest, FastifyServerFactory } from "fastify";
import { parseProjectTurnInput } from "../../rpc/project/validation.js";
import { createNodeId, createProjectId } from "../brand/ids.js";
import { describeNode, getProject, summarize } from "../host/project/view.js";
import { NodeRuns } from "../project/runs.js";
import type { StreamRpcRouter } from "../../rpc/stream/router.js";
import { registerWorkspaceRpc } from "./workspace.js";

export interface HttpHostOptions {
  readonly authenticate: (token: string) => string | undefined;
  readonly mayAccessProject: (principal: string, projectId: string) => boolean;
  readonly origin?: string;
  readonly serverFactory?: FastifyServerFactory;
  readonly workspaceRouter?: StreamRpcRouter;
}

class HttpFailure extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

const prefix = "/api/v1";
const missingNode = () => new HttpFailure(404, "node-not-found", "Node was not found.");
const denied = () => new HttpFailure(403, "forbidden", "Project access denied.");

export function createHttpHost(ctx: Context, options: HttpHostOptions) {
  const server = Fastify(options.serverFactory === undefined ? {} : { serverFactory: options.serverFactory });
  const runs = new NodeRuns(ctx);
  const shutdown = new AbortController();

  server.addHook("preClose", async () => {
    shutdown.abort();
    await runs.close();
  });
  server.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (options.origin !== undefined && request.headers.origin === options.origin) {
      reply.header("Access-Control-Allow-Origin", options.origin);
      reply.header("Vary", "Origin");
    }
  });
  server.options(`${prefix}/*`, async (request, reply) => {
    if (options.origin === undefined || request.headers.origin !== options.origin) throw denied();
    return reply.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
      .header("Access-Control-Allow-Headers", "Authorization, Content-Type, Last-Event-ID").code(204).send();
  });
  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof HttpFailure) {
      return reply.code(error.status).send({ code: error.code, message: error.message });
    }
    if (error instanceof Error && "statusCode" in error
      && typeof error.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ code: "invalid-request", message: "Invalid HTTP request." });
    }
    return reply.code(500).send({ code: "internal", message: "Operation failed." });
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

  if (options.workspaceRouter !== undefined) registerWorkspaceRpc(server, options.workspaceRouter, principal);

  function findRun(request: FastifyRequest, runId: string) {
    const identity = principal(request);
    const run = runs.get(runId);
    if (run === undefined) throw new HttpFailure(404, "run-not-found", "Run was not found.");
    access(identity, run.projectId);
    return run;
  }

  server.get(`${prefix}/projects`, async request => {
    const identity = principal(request);
    const projects = [...ctx.projects.list()].reverse().filter(project => options.mayAccessProject(identity, project.id));
    return { projects: await Promise.all(projects.map(async project => ({
      ...await summarize(ctx, project), workspaceRoot: null,
    }))) };
  });
  server.get<{ Params: { projectId: string } }>(`${prefix}/projects/:projectId`, async request => {
    const { projectId } = request.params;
    access(principal(request), projectId);
    if (ctx.projects.get(createProjectId(projectId)) === undefined) {
      throw new HttpFailure(404, "project-not-found", "Project was not found.");
    }
    const detail = await getProject(ctx, projectId);
    return { ...detail, project: { ...detail.project, workspaceRoot: null } };
  });

  const nodePath = `${prefix}/projects/:projectId/nodes/:nodeId`;
  type NodeRoute = { Params: { projectId: string; nodeId: string } };
  server.get<NodeRoute>(nodePath, async request => {
    const { projectId, nodeId } = request.params;
    access(principal(request), projectId);
    const node = ctx.nodes.get(createNodeId(nodeId));
    if (node === undefined || node.node.projectId !== projectId) throw missingNode();
    return { node: describeNode(ctx, node.node.projectId, node), runId: runs.latest(projectId, nodeId) };
  });
  server.post<NodeRoute>(`${nodePath}/runs`, async (request, reply) => {
    const { projectId, nodeId } = request.params;
    const identity = principal(request);
    access(identity, projectId);
    const { requestId, text } = parseSubmission(request.body, projectId, nodeId);
    const result = runs.submit(identity, projectId, nodeId, requestId, text);
    if ("missing" in result) throw missingNode();
    if ("busy" in result) throw new HttpFailure(409, "node-unavailable", "Node cannot run right now.");
    if ("conflict" in result) throw new HttpFailure(409, "request-conflict", "Request ID is already bound to different input.");
    return reply.code(202).send(result);
  });

  const runPath = `${prefix}/runs/:runId`;
  type RunRoute = { Params: { runId: string } };
  server.get<RunRoute>(runPath, async request => findRun(request, request.params.runId));
  server.post<RunRoute>(`${runPath}/cancel`, async request => {
    const run = findRun(request, request.params.runId);
    return runs.cancel(run.runId) ?? run;
  });
  server.get<RunRoute>(`${runPath}/events`, async (request, reply) => {
    const run = findRun(request, request.params.runId);
    const cursor = request.headers["last-event-id"] ?? String(run.sequence);
    if (typeof cursor !== "string" || !/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor))) {
      throw new HttpFailure(400, "invalid-cursor", "Invalid event sequence.");
    }
    if (!runs.canReplay(run.runId, Number(cursor))) {
      throw new HttpFailure(409, "resync-required", "Read a new run snapshot.");
    }
    const connection = new AbortController();
    reply.raw.once("close", () => connection.abort());
    const signal = AbortSignal.any([connection.signal, shutdown.signal]);
    const frames = async function* () {
      yield ": connected\n\n";
      for await (const event of runs.follow(run.runId, Number(cursor), signal)) {
        if (event === "heartbeat") yield ": heartbeat\n\n";
        else if (event === "resync") yield "event: resync\ndata: {}\n\n";
        else yield `id: ${event.sequence}\ndata: ${JSON.stringify(event)}\n\n`;
      }
    };
    return reply.type("text/event-stream; charset=utf-8")
      .header("X-Accel-Buffering", "no").send(Readable.from(frames()));
  });
  return server;
}

function parseSubmission(body: unknown, projectId: string, nodeId: string) {
  if (body === null || typeof body !== "object" || Object.keys(body).length !== 2) {
    throw new HttpFailure(400, "invalid-request", "Expected requestId and text.");
  }
  const input = body as { requestId?: unknown; text?: unknown };
  try {
    return parseProjectTurnInput({
      projectId, requestId: input.requestId, text: input.text, target: { kind: "node", nodeId },
    });
  } catch {
    throw new HttpFailure(400, "invalid-request", "Expected a valid requestId and non-empty text.");
  }
}
