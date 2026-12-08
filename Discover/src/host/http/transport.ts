import { Readable } from "node:stream";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { OutputValidator } from "../../../shared/http/shape.js";

export interface HttpRouteContext {
  readonly server: FastifyInstance;
  readonly principal: (request: FastifyRequest) => string;
  readonly access: (identity: string, projectId: string) => void;
  readonly shutdown: AbortSignal;
  readonly localWorkspace?: boolean;
}

export class HttpFailure extends Error {
  constructor(readonly status: number, readonly code: string, message: string,
    readonly details: Readonly<Record<string, unknown>> = {}) {
    super(message);
  }
}

export function httpFailure(error: unknown): HttpFailure {
  if (error instanceof HttpFailure) return error;
  return new HttpFailure(500, "internal", "Operation failed.");
}

export function businessFailure(code: string, message: string, details?: Readonly<Record<string, unknown>>): HttpFailure {
  const status = code === "internal" ? 500
    : code === "invalid-request" || code === "invalid-input" ? 400
    : code === "forbidden" ? 403
    : code.endsWith("-conflict") || code.endsWith("-changed") || code.endsWith("-expired")
      || code.endsWith("-active") || code === "invalid-state" || code === "auto-run-not-paused" ? 409
    : code.endsWith("-unavailable") || code.endsWith("-not-found") ? 404 : 422;
  return new HttpFailure(status, code, message, details);
}

export function parseInput<T>(parse: (value: unknown) => T, value: unknown): T {
  try {
    return parse(value);
  } catch {
    throw new HttpFailure(400, "invalid-request", "Invalid HTTP request.");
  }
}

export function requestSignal(reply: FastifyReply, shutdown: AbortSignal): AbortSignal {
  const controller = new AbortController();
  reply.raw.once("close", () => controller.abort());
  return AbortSignal.any([controller.signal, shutdown]);
}

export function sendEvents(reply: FastifyReply, shutdown: AbortSignal,
  source: (signal: AbortSignal) => AsyncIterable<unknown>, validator?: OutputValidator<unknown>): FastifyReply {
  const signal = requestSignal(reply, shutdown);
  async function* events() {
    yield ": connected\n\n";
    try {
      if (signal.aborted) return;
      for await (const event of source(signal)) {
        if (signal.aborted) return;
        yield `data: ${JSON.stringify(validator === undefined ? event : validator.parse(event))}\n\n`;
      }
      if (!signal.aborted) validator?.end();
    } catch (error) {
      if (signal.aborted) return;
      const { code, message, details } = httpFailure(error);
      yield `event: error\ndata: ${JSON.stringify({ code, message, details })}\n\n`;
    }
  }
  return reply.type("text/event-stream; charset=utf-8").header("X-Accel-Buffering", "no")
    .send(Readable.from(events(), { signal }));
}
