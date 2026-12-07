import { RpcError } from "../../../../rpc/errors.js";
import { NdjsonDecoder } from "../../../../rpc/ndjson.js";
import { RPC_PROTOCOL_VERSION } from "../../../../rpc/protocol.js";
import type { RpcMethod } from "../../../../rpc/protocol.js";
import type { RpcStreamOptions } from "../../../../rpc/stream.js";
import { createOutputValidator } from "../../../../rpc/stream/validation.js";
import { parseRpcServerFrame } from "../../../../rpc/validation.js";

export class WebWorkspaceHost {
  constructor(private readonly request: typeof fetch = (input, init) => globalThis.fetch(input, init)) {}

  async *stream<TInput, TOutput>(method: RpcMethod<TInput, TOutput>, input: TInput,
    { signal }: RpcStreamOptions = {}): AsyncGenerator<TOutput> {
    const id = crypto.randomUUID();
    const params = method.parseInput(input);
    const validator = createOutputValidator(method, params);
    const decoder = new NdjsonDecoder(parseRpcServerFrame);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      const response = await this.request("/api/v1/local/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: RPC_PROTOCOL_VERSION, type: "open", id, method: method.name, params }),
        signal: signal ?? null,
        redirect: "error",
      });
      if (!response.ok || response.body === null
        || !response.headers.get("content-type")?.startsWith("application/x-ndjson")) {
        throw new RpcError("connection-closed", "Local workspace Host is unavailable");
      }
      reader = response.body.getReader();
      while (true) {
        const chunk = await reader.read();
        const frames = chunk.done ? decoder.finish() : decoder.push(chunk.value);
        for (const frame of frames) {
          if (frame.id !== id) throw new RpcError("invalid-frame", "Workspace response has the wrong request ID");
          if (frame.type === "item") yield validator.parse(frame.value);
          else if (frame.type === "error") throw new RpcError("remote-error", frame.error.message, { failure: frame.error });
          else {
            validator.end();
            return;
          }
        }
        if (chunk.done) throw new RpcError("connection-closed", "Workspace response ended before its terminal frame");
      }
    } catch (error: unknown) {
      if (signal?.aborted) throw new RpcError("cancelled", "Workspace request was cancelled");
      if (error instanceof RpcError) throw error;
      throw new RpcError("connection-closed", "Local workspace connection failed", { cause: error });
    } finally {
      await reader?.cancel().catch(() => undefined);
      reader?.releaseLock();
    }
  }
}
