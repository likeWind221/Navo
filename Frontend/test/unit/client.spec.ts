import { afterEach, describe, expect, it } from "vitest";
import { HttpError, api, paths, requestFailure } from "../../src/api/api.js";
import { readEvents } from "../../src/api/stream.js";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function stubFetch(respond: (request: Request) => Response | Promise<Response>): void {
  api.defaults.baseURL = "http://navo.test";
  api.defaults.env = { fetch: async input => respond(input as Request) };
}

afterEach(() => {
  delete api.defaults.baseURL;
  delete api.defaults.env;
});

async function* agentEvents() {
  const response = await api.post<ReadableStream<Uint8Array<ArrayBuffer>> | null>("/api/v1/agent", { message: "你好" }, { responseType: "stream" });
  yield* readEvents(response);
}

describe("Axios JSON", () => {
  it("使用完整地址并返回解析后的 JSON", async () => {
    let seen = "";
    stubFetch(request => {
      seen = new URL(request.url).pathname;
      return json({ ok: true });
    });
    await expect(api.get(paths.preview.cache)).resolves.toMatchObject({ data: { ok: true } });
    expect(seen).toBe("/api/v1/feed/cache");
  });

  it("非 2xx 且带 ApiFailure 时抛出 HttpError，保留 code/message/details", async () => {
    stubFetch(() => json({ code: "source-unavailable", message: "内容源未连接。", details: { retryable: false } }, 503));
    const error = await api.post(paths.preview.search).catch((value: unknown) => value);
    expect(error).toBeInstanceOf(HttpError);
    const httpError = error as HttpError;
    expect(httpError.status).toBe(503);
    expect(httpError.failure).toEqual({ code: "source-unavailable", message: "内容源未连接。", details: { retryable: false } });
  });

  it("响应体不是 ApiFailure 时退回 HTTP 状态说明", async () => {
    stubFetch(() => json({ unexpected: true }, 500));
    const error = await api.post(paths.preview.search).catch((value: unknown) => value);
    expect((error as HttpError).failure).toEqual({ code: "internal", message: "HTTP 500" });
  });

  it("无效 JSON 保留成功与失败响应的错误语义", async () => {
    stubFetch(() => new Response("<html>", { status: 200 }));
    await expect(api.get(paths.preview.cache)).rejects.toBeInstanceOf(SyntaxError);
    stubFetch(() => new Response("<html>", { status: 502 }));
    await expect(api.get(paths.preview.cache)).rejects.toMatchObject({
      status: 502,
      failure: { code: "internal", message: "HTTP 502" },
    });
  });

  it("请求体存在时自动补 Content-Type", async () => {
    let sent: Request | undefined;
    stubFetch(request => {
      sent = request;
      return json({});
    });
    await api.post(paths.preview.search, { keyword: "视频" });
    expect(sent?.headers.get("Content-Type")).toBe("application/json");
    expect(await sent?.text()).toBe('{"keyword":"视频"}');
  });

  it("Axios 取消归一为 cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    stubFetch(() => { throw new Error("已取消的请求不应发送"); });
    const error = await api.get(paths.preview.cache, { signal: controller.signal }).catch((value: unknown) => value);
    expect(requestFailure(error).code).toBe("cancelled");
  });
});

describe("readEvents", () => {
  function sse(...frames: readonly string[]): Response {
    return new Response(frames.join(""), { headers: { "content-type": "text/event-stream" } });
  }

  it("按帧产出 event 与 data", async () => {
    stubFetch(() => sse('event: delta\ndata: {"text":"你好"}\n\n', 'event: done\ndata: {}\n\n'));
    const received: { event: string; data: unknown }[] = [];
    for await (const frame of agentEvents()) received.push(frame);
    expect(received).toEqual([{ event: "delta", data: { text: "你好" } }, { event: "done", data: {} }]);
  });

  it("连接仍打开时就能收到事件，停止迭代会取消响应体", async () => {
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const encoder = new TextEncoder();
        controller.enqueue(encoder.encode('event: delta\ndata: {"text":'));
        controller.enqueue(encoder.encode('"你好"}\n\n'));
      },
      cancel() { cancelled = true; },
    });
    stubFetch(() => new Response(stream, { headers: { "content-type": "text/event-stream" } }));
    const events = agentEvents();
    try {
      await expect(events.next()).resolves.toEqual({ done: false, value: { event: "delta", data: { text: "你好" } } });
    } finally {
      await events.return(undefined);
    }
    await expect.poll(() => cancelled).toBe(true);
  });

  it("流式请求的 HTTP 错误保留 JSON 错误信息", async () => {
    stubFetch(() => json({ code: "thread-not-found", message: "会话不存在。" }, 404));
    await expect(agentEvents().next()).rejects.toMatchObject({
      status: 404,
      failure: { code: "thread-not-found", message: "会话不存在。" },
    });
  });

  it("error 帧直接抛出 HttpError", async () => {
    stubFetch(() => sse('event: error\ndata: {"code":"cancelled","message":"已取消。"}\n\n'));
    await expect(agentEvents().next()).rejects.toMatchObject({ failure: { code: "cancelled" } });
  });

  it("非事件流响应按 502 处理", async () => {
    stubFetch(() => json({ ok: true }));
    await expect(agentEvents().next()).rejects.toMatchObject({
      status: 502,
      failure: { code: "invalid-output" },
    });
  });
});

describe("错误归一化", () => {
  it("HttpError 透传 ApiFailure", () => {
    const failure = { code: "not-connected", message: "未连接。" };
    expect(requestFailure(new HttpError(401, failure))).toEqual(failure);
  });

  it("取消归一为 cancelled，其它异常归一为 host-unavailable", () => {
    expect(requestFailure(new DOMException("aborted", "AbortError")).code).toBe("cancelled");
    expect(requestFailure(new TypeError("fetch failed")).code).toBe("host-unavailable");
  });
});

