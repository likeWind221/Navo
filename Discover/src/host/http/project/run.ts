import { Readable } from "node:stream";
import type { Context } from "../../../lifecycle.js";
import type { FastifyRequest } from "fastify";
import { parseProjectTurnInput } from "../../../../shared/http/project/validation.js";
import { createNodeId, createProjectId } from "../../../brand/index.js";
import { NodeRuns } from "../../../project/runs.js";
import { describeNode } from "./view.js";
import { HttpFailure, parseInput, requestSignal, type HttpRouteContext } from "../transport.js";

const nodePath = "/api/v1/projects/:projectId/nodes/:nodeId";
const runPath = "/api/v1/runs/:runId";
type NodeRoute = { Params: { projectId: string; nodeId: string } };
type RunRoute = { Params: { runId: string } };
type RunDetailRoute = RunRoute & { Querystring: { detail?: "turn" } };
const missingNode = () => new HttpFailure(404, "node-not-found", "Node was not found.");

export function registerRunRoutes(ctx: Context, transport: HttpRouteContext): void {
  const { server, principal, access, shutdown } = transport;
  const runs = new NodeRuns(ctx);
  server.addHook("preClose", async () => { await runs.close(); });

  function findRun(request: FastifyRequest, runId: string) {
    const identity = principal(request);
    const run = runs.get(runId);
    if (run === undefined) throw new HttpFailure(404, "run-not-found", "Run was not found.");
    access(identity, run.projectId);
    return run;
  }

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

  server.get<RunDetailRoute>(runPath, async request => {
    const run = findRun(request, request.params.runId);
    return request.query.detail === "turn" ? runs.getTurn(run.runId) ?? run : run;
  });
  server.post<RunRoute>(`${runPath}/cancel`, async request => {
    const run = findRun(request, request.params.runId);
    return runs.cancel(run.runId) ?? run;
  });
  server.get<RunDetailRoute>(`${runPath}/events`, async (request, reply) => {
    const run = findRun(request, request.params.runId);
    const { detail } = request.query;
    const cursor = request.headers["last-event-id"] ?? String(run.sequence);
    if (typeof cursor !== "string" || !/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor))) {
      throw new HttpFailure(400, "invalid-cursor", "Invalid event sequence.");
    }
    if (!runs.canReplay(run.runId, Number(cursor))) {
      throw new HttpFailure(409, "resync-required", "Read a new run snapshot.");
    }
    const signal = requestSignal(reply, shutdown);
    async function* frames() {
      yield ": connected\n\n";
      for await (const event of runs.follow(run.runId, Number(cursor), signal)) {
        if (event === "heartbeat") yield ": heartbeat\n\n";
        else if (event === "resync") yield "event: resync\ndata: {}\n\n";
        else if (event.type !== "turn" || detail === "turn") {
          yield `id: ${event.sequence}\ndata: ${JSON.stringify(event)}\n\n`;
        }
      }
    }
    return reply.type("text/event-stream; charset=utf-8")
      .header("X-Accel-Buffering", "no").send(Readable.from(frames(), { signal }));
  });
}

function parseSubmission(body: unknown, projectId: string, nodeId: string) {
  if (body === null || typeof body !== "object" || Object.keys(body).length !== 2) {
    throw new HttpFailure(400, "invalid-request", "Expected requestId and text.");
  }
  const input = body as { requestId?: unknown; text?: unknown };
  return parseInput(parseProjectTurnInput, {
    projectId, requestId: input.requestId, text: input.text, target: { kind: "node", nodeId },
  });
}
