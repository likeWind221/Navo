import { expect, it, vi } from "vitest";
import { HttpNodeApi } from "./client.js";

it("uses the same authenticated API for project reads and node submission", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ projects: [] }))
    .mockResolvedValueOnce(Response.json({ runId: "run-one" }, { status: 202 }));
  const api = new HttpNodeApi({ origin: "http://127.0.0.1:4170", token: "owner" }, request);
  await expect(api.projects()).resolves.toEqual({ projects: [] });
  await expect(api.submit("project", "node", "receipt", "Work")).resolves.toEqual({ runId: "run-one" });
  expect(request.mock.calls[1]).toMatchObject([
    "http://127.0.0.1:4170/api/v1/projects/project/nodes/node/runs",
    { method: "POST", headers: expect.any(Headers), body: JSON.stringify({ requestId: "receipt", text: "Work" }) },
  ]);
  expect(new Headers(request.mock.calls[1]?.[1]?.headers).get("authorization")).toBe("Bearer owner");
});

it("calls native browser fetch with its global receiver", async () => {
  vi.stubGlobal("fetch", function (this: unknown) {
    expect(this).toBe(globalThis);
    return Promise.resolve(Response.json({ projects: [] }));
  });
  try {
    await expect(new HttpNodeApi({ origin: "", token: "owner" }).projects()).resolves.toEqual({ projects: [] });
  } finally {
    vi.unstubAllGlobals();
  }
});

it("leaves local Web authentication to the same-origin proxy", async () => {
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ projects: [] }));
  await new HttpNodeApi(undefined, request).projects();

  expect(request.mock.calls[0]?.[0]).toBe("/api/v1/projects");
  expect(new Headers(request.mock.calls[0]?.[1]?.headers).has("Authorization")).toBe(false);
});

it("resumes SSE from the snapshot cursor and parses fragmented frames", async () => {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const text of [": connected\n\nid: 4\nda", "ta: {\"type\":\"text\",\"sequence\":4,\"text\":\"你好\"}\n\n",
        "event: resync\ndata: {}\n\n"]) controller.enqueue(encoder.encode(text));
      controller.close();
    },
  });
  const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(stream, {
    headers: { "content-type": "text/event-stream" },
  }));
  const api = new HttpNodeApi({ origin: "", token: "owner" }, request);
  const event = vi.fn();
  await expect(api.follow("run-one", 3, new AbortController().signal, event)).resolves.toBe("resync");
  expect(event).toHaveBeenCalledExactlyOnceWith({ sequence: 4, type: "text", text: "你好" });
  expect(new Headers(request.mock.calls[0]?.[1]?.headers).get("last-event-id")).toBe("3");
});
