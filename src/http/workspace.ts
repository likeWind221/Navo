import { once } from "node:events";
import { PassThrough } from "node:stream";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { encodeNdjson } from "../../rpc/ndjson.js";
import type { RpcClientFrame } from "../../rpc/protocol.js";
import { AsyncQueue } from "../../rpc/stream/queue.js";
import type { StreamRpcRouter } from "../../rpc/stream/router.js";
import { StreamRpcServer } from "../../rpc/stream/server.js";
import { parseRpcClientFrame } from "../../rpc/validation.js";

export function registerWorkspaceRpc(server: FastifyInstance, router: StreamRpcRouter,
  authenticate: (request: FastifyRequest) => string): void {
  const shutdown = new AbortController();
  const active = new Set<Promise<void>>();
  server.addHook("preClose", async () => {
    shutdown.abort();
    await Promise.allSettled(active);
  });

  server.post("/api/v1/local/workspace", (request, reply) => {
    authenticate(request);
    if (shutdown.signal.aborted) return reply.code(503).send({ message: "Workspace is closing." });
    let frame: RpcClientFrame;
    try {
      frame = parseRpcClientFrame(request.body);
    } catch {
      return reply.code(400).send({ message: "Expected a valid workspace RPC request." });
    }
    if (frame.type !== "open") return reply.code(400).send({ message: "Expected an RPC open frame." });

    const output = new PassThrough();
    const incoming = new AsyncQueue<RpcClientFrame>();
    const controller = new AbortController();
    const cancel = (): void => {
      controller.abort();
      incoming.end();
      output.destroy();
    };
    reply.raw.once("close", cancel);
    shutdown.signal.addEventListener("abort", cancel, { once: true });
    incoming.push(frame);
    const rpc = new StreamRpcServer({
      incoming,
      async send(response) {
        if (controller.signal.aborted) return;
        if (!output.write(encodeNdjson(response))) {
          try {
            await once(output, "drain", { signal: controller.signal });
          } catch (error) {
            if (!controller.signal.aborted) throw error;
          }
        }
        if (response.type !== "item") incoming.end();
      },
      close: cancel,
    }, router);
    const task = rpc.serve().then(() => { output.end(); }, () => { cancel(); }).finally(() => {
      active.delete(task);
      shutdown.signal.removeEventListener("abort", cancel);
    });
    active.add(task);
    return reply.type("application/x-ndjson; charset=utf-8").send(output);
  });
}
