import type { AxiosResponse } from "axios";
import { ParseError } from "eventsource-parser";
import { EventSourceParserStream } from "eventsource-parser/stream";
import { HttpError, parseFailure } from "./api.js";

export async function* readEvents<T>(
  response: AxiosResponse<ReadableStream<Uint8Array<ArrayBuffer>> | null>,
  signal?: AbortSignal,
): AsyncGenerator<{ event: string; data: T }> {
  const { data: stream, headers } = response;
  if (stream === null || !String(headers["content-type"]).startsWith("text/event-stream")) {
    await stream?.cancel().catch(() => undefined);
    throw new HttpError(502, { code: "invalid-output", message: "服务未返回事件流。" });
  }

  const reader = stream.pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream({ maxBufferSize: 1_048_576 }))
    .getReader();
  try {
    while (true) {
      signal?.throwIfAborted();
      const frame = await reader.read();
      if (frame.done) return;
      signal?.throwIfAborted();
      const event = frame.value.event ?? "message";
      const data: unknown = JSON.parse(frame.value.data);
      if (event === "error") throw new HttpError(0, parseFailure(data, "操作失败。"));
      yield { event, data: data as T };
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new HttpError(502, { code: "invalid-output", message: "服务返回了无效事件。" });
    }
    if (error instanceof ParseError && error.type === "max-buffer-size-exceeded") {
      throw new HttpError(502, { code: "invalid-output", message: "服务返回的事件过大。" });
    }
    throw error;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
