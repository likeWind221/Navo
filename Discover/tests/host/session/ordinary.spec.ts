import { describe, expect, it } from "vitest";

import type { OrdinarySessionEntryV1 } from "../../../shared/http/session.js";
import { modelResponse } from "../../helpers/runtime.js";
import { host, sessionsPath } from "./helpers.js";

describe("HTTP ordinary sessions", () => {
  it("creates, lists, renames, archives, and restores an ordinary session", async () => {
    const { client, server } = await host();
    const denied = await server.inject({ url: sessionsPath });
    expect(denied.statusCode).toBe(401);

    const created = await client.inject("POST", sessionsPath, { title: "Original" });
    expect(created.statusCode).toBe(201);
    const { sessionId, revision } = created.json<OrdinarySessionEntryV1>();
    const path = `${sessionsPath}/${sessionId}`;
    const initial = await client.inject("GET", `${sessionsPath}?query=ORIGINAL&status=active&limit=1`);
    expect(initial.json()).toMatchObject({ entries: [{ sessionId, title: "Original" }] });

    const mismatch = await client.inject("POST", `${path}/rename`, { sessionId: "another", title: "Invalid", expectedRevision: revision });
    expect(mismatch.statusCode).toBe(400);
    const renamed = await client.inject("POST", `${path}/rename`, { title: "Updated", expectedRevision: revision });
    expect(renamed.json()).toMatchObject({ sessionId, title: "Updated", revision: revision + 1 });
    const conflict = await client.inject("POST", `${path}/archive`, { expectedRevision: revision });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json()).toMatchObject({ code: "session-revision-conflict" });

    const archived = await client.inject("POST", `${path}/archive`, { expectedRevision: revision + 1 });
    expect(archived.json()).toMatchObject({ sessionId, status: "archived" });
    const restored = await client.inject("POST", `${path}/restore`, { expectedRevision: revision + 2 });
    expect(restored.json()).toMatchObject({ sessionId, status: "active" });
  });

  it("rejects archived sessions before running the model", async () => {
    const { ctx, client, adapter } = await host();
    const { sessionId, revision } = ctx.sessionDirectory.create("Archived");
    ctx.sessionDirectory.archive(sessionId, revision);

    const response = await client.inject("POST", `${sessionsPath}/${sessionId}/turns`, {
      requestId: "archived", text: "hello",
    });
    expect(response.headers["content-type"]).toContain("text/event-stream");
    expect(response.body).toContain("event: error");
    expect(response.body).toContain('"code":"session-archived"');
    expect(adapter.requests).toHaveLength(0);
  });

  it("streams a model turn and makes the messages available in history", async () => {
    const { ctx, client, server } = await host([modelResponse([{ type: "text", text: "hello back" }])]);
    const { sessionId } = ctx.sessionDirectory.create("Conversation");
    const url = `${sessionsPath}/${sessionId}/turns`;

    const invalid = await server.inject({ method: "POST", url,
      headers: { authorization: "Bearer session-test", "content-type": "application/json" }, payload: "not-json" });
    expect(invalid.statusCode).toBe(400);
    const response = await client.inject("POST", url, {
      requestId: "turn", text: "hello",
    });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('"type":"turn-started"');
    expect(response.body).toContain('"type":"turn-completed"');
    expect((await client.history({ sessionId, limit: 50 })).entries).toMatchObject([
      { message: { role: "user", content: [{ type: "text", text: "hello" }] } },
      { message: { role: "assistant", content: [{ type: "text", text: "hello back" }] } },
    ]);
  });

  it("cancels a running turn when the SSE connection closes", async () => {
    const { ctx, server, adapter } = await host([{ kind: "hang", eventsBeforeHang: [
      { type: "content-started", contentIndex: 0, contentType: "text" },
      { type: "content-delta", contentIndex: 0, contentType: "text", delta: "partial" },
    ] }]);
    const { sessionId } = ctx.sessionDirectory.create("Conversation");
    const origin = await server.listen({ host: "127.0.0.1", port: 0 });
    const controller = new AbortController();
    const response = await fetch(`${origin}${sessionsPath}/${sessionId}/turns`, {
      method: "POST", signal: controller.signal,
      headers: { authorization: "Bearer session-test", "content-type": "application/json", connection: "close" },
      body: JSON.stringify({ requestId: "cancel", text: "hello" }),
    });
    try {
      expect(response.headers.get("content-type")).toContain("text/event-stream");
      await expect.poll(() => adapter.requests).toHaveLength(1);
    } finally {
      controller.abort();
    }
    await expect.poll(() => ctx.sessions.getEvents(sessionId).at(-1)).toMatchObject({
      type: "turn-ended", data: { status: "cancelled" },
    });
    expect(adapter.requests[0]?.signal?.aborted).toBe(true);
  });

  it("streams session commands with the invocation identifier", async () => {
    const { ctx, client } = await host();
    const { sessionId } = ctx.sessionDirectory.create();
    const response = await client.inject("POST", `${sessionsPath}/${sessionId}/commands`, {
      commandId: "command", name: "hello", args: "",
    });
    expect(response.statusCode).toBe(200);
    const events = response.body.split("\n").flatMap(line =>
      line.startsWith("data: ") ? [JSON.parse(line.slice(6))] : []);
    expect(events).toMatchObject([
      { commandId: "command", type: "command-started" },
      { commandId: "command", type: "command-completed", summary: "hello" },
    ]);
  });

  it("applies project authorization to a project-bound session", async () => {
    const { ctx, client } = await host();
    const { mainSessionId } = ctx.projects.create({ name: "Private project", goal: "Private goal" });
    await expect(client.context(mainSessionId)).rejects.toMatchObject({ status: 403, code: "forbidden" });
    await expect(client.history({ sessionId: mainSessionId, limit: 50 })).rejects.toMatchObject({ status: 403 });
    const response = await client.inject("POST", `${sessionsPath}/context/events`, { sessionId: mainSessionId });
    expect(response.statusCode).toBe(403);
  });
});
