import { describe, expect, it } from "vitest";
import { HttpClient, HttpError, jsonBody, requestFailure, result } from "../client.js";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function clientReturning(respond: (url: string, init?: RequestInit) => Response): HttpClient {
  return new HttpClient(async (input, init) => respond(String(input), init));
}

describe("HttpClient.json", () => {
  it("统一加 /api/v1 前缀并返回解析后的 JSON", async () => {
    let seen = "";
    const client = clientReturning(url => {
      seen = url;
      return json({ ok: true });
    });
    await expect(client.json("/feed/cache")).resolves.toEqual({ ok: true });
    expect(seen).toBe("/api/v1/feed/cache");
  });

  it("非 2xx 且带 ApiFailure 时抛出 HttpError，保留 code/message/details", async () => {
    const client = clientReturning(() => json({ code: "source-unavailable", message: "内容源未连接。", details: { retryable: false } }, 503));
    const error = await client.json("/feed/search").catch((value: unknown) => value);
    expect(error).toBeInstanceOf(HttpError);
    const httpError = error as HttpError;
    expect(httpError.status).toBe(503);
    expect(httpError.failure).toEqual({ code: "source-unavailable", message: "内容源未连接。", details: { retryable: false } });
  });

  it("响应体不是 ApiFailure 时退回 HTTP 状态说明", async () => {
    const client = clientReturning(() => json({ unexpected: true }, 500));
    const error = await client.json("/feed/search").catch((value: unknown) => value);
    expect((error as HttpError).failure).toEqual({ code: "internal", message: "HTTP 500" });
  });

  it("请求体存在时自动补 Content-Type", async () => {
    let headers: Headers | undefined;
    const client = clientReturning((_url, init) => {
      headers = new Headers(init?.headers);
      return json({});
    });
    await client.json("/feed/search", jsonBody({ keyword: "视频" }));
    expect(headers?.get("Content-Type")).toBe("application/json");
  });
});

describe("HttpClient.events", () => {
  function sse(...frames: readonly string[]): Response {
    return new Response(frames.join(""), { headers: { "content-type": "text/event-stream" } });
  }

  it("按帧产出 event 与 data", async () => {
    const client = clientReturning(() => sse('event: delta\ndata: {"text":"你好"}\n\n', 'event: done\ndata: {}\n\n'));
    const received: { event: string; data: unknown }[] = [];
    for await (const frame of client.events("/agent")) received.push(frame);
    expect(received).toEqual([{ event: "delta", data: { text: "你好" } }, { event: "done", data: {} }]);
  });

  it("error 帧直接抛出 HttpError", async () => {
    const client = clientReturning(() => sse('event: error\ndata: {"code":"cancelled","message":"已取消。"}\n\n'));
    const error = await (async () => {
      for await (const _frame of client.events("/agent")) { /* 不应产出任何帧 */ }
    })().catch((value: unknown) => value);
    expect((error as HttpError).failure.code).toBe("cancelled");
  });

  it("非事件流响应按 502 处理", async () => {
    const client = clientReturning(() => json({ ok: true }));
    const error = await (async () => {
      for await (const _frame of client.events("/agent")) { /* 同上 */ }
    })().catch((value: unknown) => value);
    expect((error as HttpError).status).toBe(502);
    expect((error as HttpError).failure.code).toBe("invalid-output");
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

  it("result() 把成功与失败收成同一个联合类型", async () => {
    const failure = (error: unknown) => ({ code: "failed", message: String(error) });
    await expect(result(Promise.resolve(1), failure)).resolves.toEqual({ type: "ok", value: 1 });
    await expect(result(Promise.reject(new Error("boom")), failure)).resolves.toEqual({
      type: "failed",
      failure: { code: "failed", message: "Error: boom" },
    });
  });
});

describe("jsonBody", () => {
  it("默认 POST，可指定方法与取消信号", () => {
    const controller = new AbortController();
    const init = jsonBody({ keyword: "a" }, "POST", controller.signal);
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"keyword":"a"}');
    expect(init.signal).toBe(controller.signal);
  });
});
