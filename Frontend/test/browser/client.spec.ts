import { once } from "node:events";
import { createServer } from "node:http";
import { expect } from "vitest";
import { test } from "./fixture.js";

test("Axios 通过 Chromium 逐帧读取 POST SSE，并在取消后关闭连接", async ({ web: { page, url } }) => {
  let disconnected = false;
  let method: string | undefined;
  const server = createServer((request, response) => {
    response.setHeader("Access-Control-Allow-Origin", new URL(url).origin);
    if (request.method === "OPTIONS") {
      response.writeHead(204, { "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "content-type" });
      response.end();
      return;
    }
    method = request.method;
    request.resume();
    response.on("close", () => { disconnected = true; });
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    response.write('event: delta\ndata: {"text":"你好"}\n\n');
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("SSE 测试服务缺少监听地址。");
    await page.goto(url);
    const result = await page.evaluate(async ({ moduleUrl, baseURL }) => {
      const importModule = new Function("url", "return import(url)") as
        <T>(url: string) => Promise<T>;
      const { api, requestFailure } = await importModule<typeof import("../../src/api/api.js")>(moduleUrl);
      const { readEvents } = await importModule<typeof import("../../src/api/stream.js")>(new URL("./stream.ts", moduleUrl).href);
      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);
      const response = await api.post<ReadableStream<Uint8Array<ArrayBuffer>> | null>("/turns", { message: "你好" }, {
        baseURL, responseType: "stream", signal,
      });
      const events = readEvents(response, signal);
      const first = await events.next();
      const pending = events.next();
      controller.abort();
      const cancellation = await pending.catch((error: unknown) => requestFailure(error).code);
      return { first, cancellation };
    }, { moduleUrl: new URL("/src/api/api.ts", url).href, baseURL: `http://127.0.0.1:${address.port}/api/v1` });

    expect(method).toBe("POST");
    expect(result).toEqual({
      first: { done: false, value: { event: "delta", data: { text: "你好" } } },
      cancellation: "cancelled",
    });
    await expect.poll(() => disconnected).toBe(true);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
