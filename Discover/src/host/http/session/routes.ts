import type { Context } from "../../../lifecycle.js";
import type { FastifyRequest } from "fastify";

import { parseAgentTurnInput } from "../../../../shared/http/agent.js";
import { createCommandOutputValidator, parseSessionCommandInput } from "../../../../shared/http/command.js";
import { createTurnOutputValidator } from "../../../../shared/http/content/stream.js";
import { sessionContextFollowContract } from "../../../../shared/http/session.js";
import {
  parseSessionContextFollowInput,
  parseSessionContextInput,
  parseSessionHistoryInput,
} from "../../../../shared/http/session/validation.js";
import {
  parseOrdinarySessionCreateInput,
  parseOrdinarySessionListInput,
  parseOrdinarySessionMutationInput,
  parseOrdinarySessionRenameInput,
} from "../../../../shared/http/session/ordinary.js";
import { createSessionId } from "../../../brand/index.js";
import { resolveAgentBinding } from "../../../project/binding.js";
import { createSessionCommandHandler } from "./command.js";
import type { KernelHostConfig } from "../../config.js";
import { createSessionContextFollowHandler } from "./follow.js";
import { toSessionFailure } from "./failure.js";
import { readSessionHistory } from "./history.js";
import { createSessionContextSnapshot } from "./snapshot.js";
import { createSessionTurnHandler } from "./turn.js";
import { HttpFailure, parseInput, sendEvents } from "../transport.js";
import type { HttpRouteContext } from "../transport.js";

interface SessionParams {
  readonly id: string;
}

interface PageQuery {
  readonly limit?: string;
  readonly cursor?: string;
}

interface ListQuery extends PageQuery {
  readonly query?: string;
  readonly status?: string;
}

const sessionsPath = "/api/v1/sessions";
const sessionPath = `${sessionsPath}/:id`;

export function registerSessionRoutes(ctx: Context, transport: HttpRouteContext, config: KernelHostConfig["agent"]): void {
  const { server, principal, access, shutdown } = transport;
  const runTurn = createSessionTurnHandler(ctx, config);
  const runCommand = createSessionCommandHandler(ctx);
  const followContext = createSessionContextFollowHandler(ctx);

  function authorizeSession(identity: string, sessionId: string) {
    const id = createSessionId(sessionId);
    const binding = resolveAgentBinding(ctx, id);
    if (binding !== undefined) access(identity, binding.projectId);
    return { id, binding };
  }

  server.get<{ Querystring: ListQuery }>(sessionsPath, request => {
    principal(request);
    const input = parseInput(parseOrdinarySessionListInput, {
      ...request.query,
      ...pageInput(request.query),
      status: request.query.status ?? "all",
    });
    return directoryResult(() => ctx.sessionDirectory.list(input));
  });

  server.post(sessionsPath, async (request, reply) => {
    principal(request);
    const input = parseInput(parseOrdinarySessionCreateInput, request.body === undefined ? {} : request.body);
    return reply.code(201).send(directoryResult(() => ctx.sessionDirectory.create(input.title)));
  });

  server.get<{ Params: SessionParams }>(`${sessionPath}/context`, request => {
    const identity = principal(request);
    const input = parseInput(parseSessionContextInput, { sessionId: request.params.id });
    const { id } = authorizeSession(identity, input.sessionId);
    return createSessionContextSnapshot(ctx, id);
  });

  server.get<{ Params: SessionParams; Querystring: PageQuery }>(`${sessionPath}/history`, request => {
    const identity = principal(request);
    const input = parseInput(parseSessionHistoryInput, {
      ...pageInput(request.query),
      sessionId: request.params.id,
    });
    const { id } = authorizeSession(identity, input.sessionId);
    return readSessionHistory(ctx, id, input);
  });

  server.post(`${sessionsPath}/context/events`, (request, reply) => {
    const identity = principal(request);
    const input = parseInput(parseSessionContextFollowInput, request.body);
    authorizeSession(identity, input.sessionId);
    return sendEvents(reply, shutdown, signal => followContext(input, signal), sessionContextFollowContract.createOutputValidator?.(input));
  });

  server.post<{ Params: SessionParams }>(`${sessionPath}/turns`, (request, reply) => {
    const identity = principal(request);
    const input = parseInput(parseAgentTurnInput, sessionBody(request));
    const { binding } = authorizeSession(identity, input.sessionId);
    if (binding !== undefined) throw new HttpFailure(409, "session-not-ordinary", "Use the project turn endpoint for this session.");
    return sendEvents(reply, shutdown, signal => runTurn(input, signal), createTurnOutputValidator(input));
  });

  server.post<{ Params: SessionParams }>(`${sessionPath}/commands`, (request, reply) => {
    const identity = principal(request);
    const input = parseInput(parseSessionCommandInput, sessionBody(request));
    authorizeSession(identity, input.sessionId);
    return sendEvents(reply, shutdown, signal => runCommand(input, signal), createCommandOutputValidator(input));
  });

  server.post<{ Params: SessionParams }>(`${sessionPath}/rename`, request => {
    const identity = principal(request);
    const input = parseInput(parseOrdinarySessionRenameInput, sessionBody(request));
    const { id } = authorizeSession(identity, input.sessionId);
    return directoryResult(() => ctx.sessionDirectory.rename(id, input.title, input.expectedRevision));
  });
  server.post<{ Params: SessionParams }>(`${sessionPath}/archive`, request => {
    const identity = principal(request);
    const input = parseInput(parseOrdinarySessionMutationInput, sessionBody(request));
    const { id } = authorizeSession(identity, input.sessionId);
    return directoryResult(() => ctx.sessionDirectory.archive(id, input.expectedRevision));
  });
  server.post<{ Params: SessionParams }>(`${sessionPath}/restore`, request => {
    const identity = principal(request);
    const input = parseInput(parseOrdinarySessionMutationInput, sessionBody(request));
    const { id } = authorizeSession(identity, input.sessionId);
    return directoryResult(() => ctx.sessionDirectory.restore(id, input.expectedRevision));
  });
}

function sessionBody(request: FastifyRequest<{ Params: SessionParams }>): unknown {
  const { body, params } = request;
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpFailure(400, "invalid-input", "Expected a JSON object.");
  }
  if ("sessionId" in body && body.sessionId !== params.id) {
    throw new HttpFailure(400, "invalid-input", "The session ID must match the URL.");
  }
  return { ...body, sessionId: params.id };
}

function pageInput(query: PageQuery) {
  if (query.limit !== undefined && (typeof query.limit !== "string" || !/^\d+$/.test(query.limit))) {
    throw new HttpFailure(400, "invalid-input", "The page limit must be a positive integer.");
  }
  return {
    limit: query.limit === undefined ? 50 : Number(query.limit),
    ...(query.cursor === undefined ? {} : { cursor: parseCursor(query.cursor) }),
  };
}

function parseCursor(cursor: string): unknown {
  if (typeof cursor === "string") {
    try { return JSON.parse(cursor) as unknown; } catch {}
  }
  throw new HttpFailure(400, "invalid-input", "The cursor must be valid JSON.");
}

function directoryResult<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error: unknown) {
    throw toSessionFailure(error);
  }
}
