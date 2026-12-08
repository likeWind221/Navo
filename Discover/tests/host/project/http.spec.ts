import { afterEach, expect, it } from "vitest";
import { join } from "node:path";
import { createApp } from "../../../src/app.js";
import { createToolCallId } from "../../../src/brand/index.js";
import { createHttpHost } from "../../../src/host/http/server.js";
import { SUBMIT_COMPLETION_TOOL_NAME } from "../../../src/tools/builtins/node/submit.js";
import { modelResponse } from "../../helpers/runtime.js";
import { host, seedRoadmap, workspace } from "./helpers.js";

const headers = { authorization: "Bearer test-owner" };
const servers: ReturnType<typeof createHttpHost>[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
});

async function fixture(entries: Parameters<typeof host>[0] = [{ kind: "hang" }, { kind: "hang" }]) {
  const { ctx, client } = await host(entries);
  const { projectId } = await client.createProject({
    name: "HTTP project", goal: "Goal", workspaceRoot: await workspace(),
  });
  const { first, second } = seedRoadmap(ctx, projectId);
  const server = createHttpHost(ctx, {
    authenticate: token => token === "test-owner" ? "owner" : token === "test-guest" ? "guest" : undefined,
    mayAccessProject: (principal, id) => principal === "owner" && id === projectId,
  });
  servers.push(server);
  const node = `/api/v1/projects/${projectId}/nodes/${first}`;
  const submit = (requestId: string, text = "Work", url = node) => server.inject({
    method: "POST", url: `${url}/runs`, headers, payload: { requestId, text },
  });
  return { ctx, server, projectId, first, second, node, submit };
}

it("authorizes project discovery and accepts a request only once", async () => {
  const { server, projectId, first, second, node, submit } = await fixture();
  const projects = "/api/v1/projects";
  expect((await server.inject({ url: projects })).statusCode).toBe(401);
  expect((await server.inject({ url: projects, headers: { authorization: "Bearer test-guest" } })).json())
    .toEqual({ projects: [] });
  expect((await server.inject({ url: projects, headers })).json()).toMatchObject({ projects: [{ projectId, workspaceRoot: null }] });
  expect((await server.inject({ url: `${projects}/${projectId}`, headers })).json())
    .toMatchObject({ project: { workspaceRoot: null }, roadmap: { nodes: [{ nodeId: first }, { nodeId: second }] } });
  expect((await submit("bad", "  ")).statusCode).toBe(400);
  expect((await submit("locked", "Work", `${projects}/${projectId}/nodes/${second}`)).statusCode).toBe(409);

  const [original, retry] = await Promise.all([submit("same"), submit("same")]);
  expect(original.statusCode).toBe(202);
  const { runId } = original.json();
  expect(retry.json()).toEqual({ runId });
  expect((await submit("same", "Different")).statusCode).toBe(409);
  expect((await submit("competing")).statusCode).toBe(409);
  expect((await server.inject({ url: node, headers })).json()).toMatchObject({ runId });
  const run = `/api/v1/runs/${runId}`;
  expect((await server.inject({ url: run, headers })).json()).toMatchObject({ runId, status: "running" });
  expect((await server.inject({ url: `${run}?detail=turn`, headers })).json())
    .toMatchObject({ runId, status: "running", requestId: "same", text: "Work" });
  expect((await server.inject({ url: run, headers: { authorization: "Bearer test-guest" } })).statusCode).toBe(403);
});

it("exposes a submitted node result separately from its finished run", async () => {
  const entry = modelResponse([{
    type: "tool-call", id: createToolCallId("submit-result"), name: SUBMIT_COMPLETION_TOOL_NAME,
    arguments: JSON.stringify({ summary: "Collected sources", resource_ids: [],
      criteria: [{ criterion_index: 1, satisfied: true, note: "Listed the sources" }], remaining: [] }),
  }], "tool-calls");
  const { server, node, submit } = await fixture([entry]);
  const { runId } = (await submit("submit-result")).json();
  await expect.poll(async () => (await server.inject({ url: `/api/v1/runs/${runId}`, headers })).json().status)
    .toBe("completed");
  expect((await server.inject({ url: node, headers })).json()).toMatchObject({
    runId, node: { status: "submitted", submission: { summary: "Collected sources", resourceIds: [] } },
  });
});

it("disconnects without stopping work, replays events, and cancels only the addressed run", async () => {
  const { ctx, server, first, submit } = await fixture();
  const { runId } = (await submit("first")).json();
  const run = `/api/v1/runs/${runId}`;
  const base = await server.listen({ host: "127.0.0.1", port: 0 });
  const controller = new AbortController();
  const response = await fetch(`${base}${run}/events`, {
    headers: { ...headers, "last-event-id": "0" }, signal: controller.signal,
  });
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  const reader = response.body!.getReader();
  let opening = "";
  while (!opening.includes("id: 1")) {
    const frame = await reader.read();
    expect(frame.done).toBe(false);
    opening += new TextDecoder().decode(frame.value);
  }
  controller.abort();
  await reader.cancel().catch(() => undefined);
  expect(ctx.projectRuntime.isNodeActive(first)).toBe(true);

  const cancel = (url: string) => server.inject({ method: "POST", url: `${url}/cancel`, headers });
  expect((await cancel(run)).statusCode).toBe(200);
  await expect.poll(async () => (await server.inject({ url: run, headers })).json().status).toBe("cancelled");
  const reopened = await fetch(`${base}${run}/events`, { headers: { ...headers, "last-event-id": "1" } });
  const replay = await reopened.text();
  expect(replay).toContain("cancelled");
  expect(replay).not.toContain('"type":"turn"');
  expect(replay).not.toContain("id: 1\n");
  expect((await server.inject({ url: `${run}/events`, headers: { ...headers, "last-event-id": "999999" } })).statusCode).toBe(409);

  const next = await submit("next");
  expect(next.statusCode).toBe(202);
  const nextUrl = `/api/v1/runs/${next.json().runId}`;
  await cancel(run);
  expect((await server.inject({ url: nextUrl, headers })).json()).toMatchObject({ status: "running" });
  await cancel(nextUrl);
});

it("recovers persisted terminal runs and marks abandoned work as interrupted", async () => {
  const storage = { path: join(await workspace(), "navo.db") };
  const config = { storage, node: { session: { model: { provider: "mock", model: "mock" } } } };
  const ctx = await createApp(config);
  const { first, second } = await (async () => {
    try {
      const project = ctx.projects.create({ name: "Recovered project", goal: "Recover runs" });
      const nodes = seedRoadmap(ctx, project.id);
      for (const [nodeId, status] of [[nodes.first, "running"], [nodes.second, "completed"]] as const) {
        ctx.storage.nodeRuns.insert({
          principal: "owner", requestId: "request", inputHash: "hash",
          snapshot: { runId: nodeId, projectId: project.id, nodeId, sequence: 3, status,
            output: status === "completed" ? "Saved output" : "", failure: null },
        });
      }
      return nodes;
    } finally {
      await ctx.fiber.dispose();
    }
  })();
  const restored = await createApp(config);
  const server = createHttpHost(restored, { authenticate: () => "owner", mayAccessProject: () => true });
  try {
    const read = async (id: string) => (await server.inject({ url: `/api/v1/runs/${id}`, headers })).json();
    expect(await read(first)).toMatchObject({ status: "interrupted", sequence: 4 });
    expect(await read(second)).toMatchObject({ status: "completed", sequence: 3, output: "Saved output" });
  } finally {
    await server.close();
    await restored.fiber.dispose();
  }
});
