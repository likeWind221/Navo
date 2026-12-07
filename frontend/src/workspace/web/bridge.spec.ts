import { expect, it, vi } from "vitest";
import { agentTurnV2Method } from "../../../../rpc/content/stream.js";
import { projectListMethod } from "../../../../rpc/project.js";
import type { RpcOpenFrame } from "../../../../rpc/protocol.js";
import type { DesktopAgentEvent } from "../../../shared/agent.js";
import { createWebWorkspace } from "./bridge.js";
import { WebWorkspaceHost } from "./host.js";

const input = { sessionId: "local-session", requestId: "request-1", text: "你好" };
const scope = { sessionId: input.sessionId, requestId: input.requestId, turnId: "turn-1" };
const step = { ...scope, stepId: "step-1", messageId: "message-1" };
const headers = { "Content-Type": "application/x-ndjson; charset=utf-8" };

it("calls the default fetch with the browser global as its receiver", async () => {
  const request = vi.fn<typeof fetch>(async function (this: typeof globalThis, _url, init) {
    if (this !== globalThis) throw new TypeError("Illegal invocation");
    const frame = JSON.parse(String(init?.body)) as RpcOpenFrame;
    return new Response(line(frame, "item", { projects: [] }) + line(frame, "end"), { headers });
  });
  vi.stubGlobal("fetch", request);
  try {
    const api = createWebWorkspace(async () => []);
    expect(await api.project.list()).toEqual({ type: "ok", value: { projects: [] } });
    expect(request).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("uses the shared project and ordinary session APIs over HTTP", async () => {
  const request = vi.fn<typeof fetch>(async (_url, init) => {
    const frame = JSON.parse(String(init?.body)) as RpcOpenFrame;
    if (frame.method === projectListMethod.name) {
      return new Response(line(frame, "item", { projects: [] }) + line(frame, "end"), { headers });
    }
    expect(frame).toMatchObject({ version: 1, type: "open", method: agentTurnV2Method.name, params: input });
    const body = line(frame, "item", { ...scope, type: "turn-started" })
      + line(frame, "item", { ...step, type: "step-started" })
      + line(frame, "item", { ...step, type: "step-completed" })
      + line(frame, "item", { ...scope, type: "turn-completed" }) + line(frame, "end");
    const bytes = new TextEncoder().encode(body);
    return new Response(new ReadableStream({
      start(stream) {
        stream.enqueue(bytes.subarray(0, 31));
        stream.enqueue(bytes.subarray(31));
        stream.close();
      },
    }), { headers });
  });
  const api = createWebWorkspace(async () => [], new WebWorkspaceHost(request));
  expect(await api.project.list()).toEqual({ type: "ok", value: { projects: [] } });
  const events: DesktopAgentEvent[] = [];
  const unsubscribe = api.agent.onEvent(event => events.push(event));

  await api.agent.startTurn(input);

  await vi.waitFor(() => expect(events).toEqual([
    { type: "turn-event", event: { ...scope, type: "turn-started" } },
    { type: "turn-event", event: { ...step, type: "step-started" } },
    { type: "turn-event", event: { ...step, type: "step-completed" } },
    { type: "turn-event", event: { ...scope, type: "turn-completed" } },
  ]));
  expect(request).toHaveBeenCalledWith("/api/v1/local/workspace", expect.objectContaining({ method: "POST" }));
  unsubscribe();
});

it("aborts a streaming request when the ordinary session is stopped", async () => {
  let signal: AbortSignal | null | undefined;
  const request: typeof fetch = async (_url, init) => {
    const frame = JSON.parse(String(init?.body)) as RpcOpenFrame;
    signal = init?.signal;
    return new Response(new ReadableStream({
      start(stream) {
        stream.enqueue(new TextEncoder().encode(line(frame, "item", { ...scope, type: "turn-started" })));
        signal?.addEventListener("abort", () => stream.error(signal?.reason), { once: true });
      },
    }), { headers });
  };
  const api = createWebWorkspace(async () => [], new WebWorkspaceHost(request));
  const listener = vi.fn();
  const unsubscribe = api.agent.onEvent(listener);
  await api.agent.startTurn(input);
  await vi.waitFor(() => expect(listener).toHaveBeenCalledWith({
    type: "turn-event", event: { ...scope, type: "turn-started" },
  }));

  await api.agent.cancelTurn(input.requestId);

  expect(signal?.aborted).toBe(true);
  await vi.waitFor(() => expect(listener).toHaveBeenLastCalledWith({
    type: "turn-event", event: { ...scope, type: "turn-cancelled" },
  }));
  unsubscribe();
});

function line(frame: RpcOpenFrame, type: "item" | "end", value?: unknown): string {
  return JSON.stringify({ version: 1, id: frame.id, type, value }) + "\n";
}
