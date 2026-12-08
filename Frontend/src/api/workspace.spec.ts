import { expect, it, vi } from "vitest";
import { HttpClient } from "../../../Discover/shared/http/client.js";
import type { AgentEvent } from "../../shared/agent.js";
import type { ProjectEvent } from "../../shared/project.js";
import { createWorkspaceApi } from "./workspace.js";

const input = { sessionId: "local-session", requestId: "request-1", text: "你好" };
const scope = { sessionId: input.sessionId, requestId: input.requestId, turnId: "turn-1" };

it("shares a same-origin JSON API between browser and desktop", async () => {
  const request = vi.fn<typeof fetch>(async function (this: typeof globalThis, url, init) {
    expect(this).toBe(globalThis);
    expect(url).toBe("/api/v1/projects");
    expect(new Headers(init?.headers).has("authorization")).toBe(false);
    return Response.json({ projects: [] });
  });
  vi.stubGlobal("fetch", request);
  try {
    await expect(createWorkspaceApi(async () => []).project.list()).resolves.toEqual({ type: "ok", value: { projects: [] } });
    expect(request).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("decodes fragmented SSE and aborts an ordinary turn without a second server API", async () => {
  let signal: AbortSignal | null | undefined;
  const request = vi.fn<typeof fetch>(async (_url, init) => {
    signal = init?.signal;
    const bytes = new TextEncoder().encode(frame({ ...scope, type: "turn-started" }));
    return new Response(new ReadableStream({
      start(stream) {
        stream.enqueue(bytes.subarray(0, 15));
        stream.enqueue(bytes.subarray(15));
        signal?.addEventListener("abort", () => stream.error(signal?.reason), { once: true });
      },
    }), { headers: { "Content-Type": "text/event-stream" } });
  });
  const api = createWorkspaceApi(async () => [], new HttpClient(request));
  const events: AgentEvent[] = [];
  api.agent.onEvent(event => events.push(event));
  await api.agent.startTurn(input);
  await vi.waitFor(() => expect(events[0]).toEqual({ type: "turn-event", event: { ...scope, type: "turn-started" } }));
  expect(request).toHaveBeenCalledWith("/api/v1/sessions/local-session/turns", expect.objectContaining({
    method: "POST", body: JSON.stringify(input),
  }));

  await api.agent.cancelTurn(input.requestId);
  expect(signal?.aborted).toBe(true);
  await vi.waitFor(() => expect(events.at(-1)).toEqual({ type: "turn-event", event: { ...scope, type: "turn-cancelled" } }));
  expect(request).toHaveBeenCalledOnce();
});

it("rejoins a persistent node run after a replay conflict using the snapshot cursor", async () => {
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ runId: "existing-run" }))
    .mockResolvedValueOnce(Response.json({ runId: "existing-run", requestId: input.requestId, text: input.text, status: "running" }))
    .mockResolvedValueOnce(Response.json({ code: "resync-required", message: "Replay expired" }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ runId: "existing-run", sequence: 8, status: "running" }))
    .mockResolvedValueOnce(new Response(frame({ type: "turn", sequence: 9, event: { ...scope, type: "turn-completed" } }),
      { headers: { "Content-Type": "text/event-stream" } }));
  const api = createWorkspaceApi(async () => [], new HttpClient(request));
  const events: ProjectEvent[] = [];
  api.project.onEvent(event => events.push(event));
  const run = await api.project.activeNode?.("project", "node");
  expect(run).toEqual({ runId: "existing-run", requestId: input.requestId, text: input.text });
  const operationId = api.project.observeNode?.("project", run!);
  await vi.waitFor(() => expect(events).toEqual([{ type: "turn-event", operationId, projectId: "project", event: {
    ...scope, type: "turn-completed",
  } }]));
  expect(request.mock.calls[4]?.[0]).toBe("/api/v1/runs/existing-run/events?detail=turn");
  expect(new Headers(request.mock.calls[4]?.[1]?.headers).get("last-event-id")).toBe("8");
  expect(request.mock.calls.every(([, init]) => init?.method !== "POST")).toBe(true);
});

it("replays events between an ordinary disconnect and a terminal node snapshot", async () => {
  const request = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ runId: "existing-run" }))
    .mockResolvedValueOnce(new Response(frame({ type: "turn", sequence: 3, event: { ...scope, type: "turn-started" } }),
      { headers: { "Content-Type": "text/event-stream" } }))
    .mockResolvedValueOnce(Response.json({ runId: "existing-run", sequence: 8, status: "completed" }))
    .mockResolvedValueOnce(new Response(frame({ type: "turn", sequence: 7, event: { ...scope, type: "turn-completed" } }),
      { headers: { "Content-Type": "text/event-stream" } }));
  const api = createWorkspaceApi(async () => [], new HttpClient(request));
  const events: ProjectEvent[] = [];
  api.project.onEvent(event => events.push(event));
  await api.project.startTurn({ projectId: "project", requestId: input.requestId, text: input.text,
    target: { kind: "node", nodeId: "node" } });
  await vi.waitFor(() => expect(events.at(-1)).toMatchObject({ type: "turn-event", event: { type: "turn-completed" } }));
  expect(new Headers(request.mock.calls[3]?.[1]?.headers).get("last-event-id")).toBe("3");
});

function frame(data: unknown): string {
  return `data: ${JSON.stringify(data)}\r\n\r\n`;
}
