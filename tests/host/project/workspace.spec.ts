import { realpath } from "node:fs/promises";
import { expect, it } from "vitest";
import { host, workspace } from "./helpers.js";

const projects = "/api/v1/projects";
const headers = { authorization: "Bearer test-owner" };

it("authenticates and validates the project creation route before changing workspace state", async () => {
  const { server } = await host();
  const payload = { name: "HTTP workspace", goal: null, workspaceRoot: await workspace() };
  const create = () => ({ method: "POST" as const, url: projects, payload });
  expect((await server.inject(create())).statusCode).toBe(401);
  expect((await server.inject({ ...create(), headers, payload: { ...payload, name: "" } })).statusCode).toBe(400);
  expect((await server.inject({ url: projects, headers })).json()).toEqual({ projects: [] });

  const response = await server.inject({ ...create(), headers });
  expect(response.statusCode).toBe(201);
  const created = response.json();
  expect(created).toMatchObject({ ...payload, workspaceRoot: await realpath(payload.workspaceRoot) });
  expect((await server.inject({ url: projects, headers })).json()).toEqual({ projects: [created] });
});

it("rejects a project identifier that disagrees with the turn route", async () => {
  const { server, client, adapter } = await host();
  const project = await client.createProject({ name: "HTTP workspace", goal: null, workspaceRoot: await workspace() });
  const response = await server.inject({
    method: "POST", url: `${projects}/${project.projectId}/main/turns`, headers,
    payload: { projectId: "different", requestId: "turn", text: "Work", target: { kind: "main" } },
  });
  expect(response.statusCode).toBe(400);
  expect(adapter.requests).toHaveLength(0);
});
