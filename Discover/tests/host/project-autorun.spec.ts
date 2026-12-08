import { describe, expect, it, vi } from "vitest";

import { createNodeId, createProjectId } from "../../src/brand/index.js";
import { host, seedRoadmap, workspace } from "./project/helpers.js";

describe("Kernel Host AutoRun methods", () => {
  it("streams a baseline and automatic public turn events without starting a run", async () => {
    const { ctx, client, adapter } = await host([{ kind: "hang" }]);
    const created = await client.createProject({
      name: "Observe", goal: "Observe automatically", workspaceRoot: await workspace(),
    });
    const { first } = seedRoadmap(ctx, created.projectId);
    const controller = new AbortController();
    const stream = client.followAutoRun(created.projectId, controller.signal);
    const iterator = stream[Symbol.asyncIterator]();
    expect((await iterator.next()).value).toEqual({ type: "snapshot", snapshot: null });
    await client.autorun(created.projectId, "start");
    expect((await iterator.next()).value).toMatchObject({ type: "run-started", snapshot: { status: "running" } });
    expect((await iterator.next()).value).toMatchObject({ type: "target-started", target: { kind: "node", nodeId: first } });
    expect((await iterator.next()).value).toMatchObject({ type: "turn-event", event: { type: "turn-started" } });
    expect(adapter.requests).toHaveLength(1);
    controller.abort();
    await iterator.next().catch(() => undefined);
    expect(ctx.projectRuntime.stopNode(createProjectId(created.projectId), createNodeId(first))).toBe(true);
  });

  it("starts AutoRun without waiting for the full execution loop", async () => {
    const { ctx, client, adapter } = await host([{ kind: "hang" }]);
    const created = await client.createProject({
      name: "AutoRun", goal: "Run automatically", workspaceRoot: await workspace(),
    });
    const { first } = seedRoadmap(ctx, created.projectId);

    const started = await client.autorun(created.projectId, "start");
    expect(started).toMatchObject({
      projectId: created.projectId,
      status: "running",
      nodeTurns: 0,
      mainTurns: 0,
      currentTarget: { kind: "node", nodeId: first },
      reason: null,
    });
    expect(adapter.requests).toHaveLength(1);

    const current = await client.autorun(created.projectId);
    expect(current).toMatchObject({
      status: "running",
      currentTarget: { kind: "node", nodeId: first },
    });

    expect(await client.autorun(created.projectId, "pause"))
      .toMatchObject({ status: "running", currentTarget: { kind: "node", nodeId: first }, reason: null });

    expect(ctx.projectRuntime.stopNode(createProjectId(created.projectId), createNodeId(first))).toBe(true);
    await vi.waitFor(() => expect(ctx.autoRun.get(createProjectId(created.projectId))?.status).toBe("paused"));

    expect(await client.autorun(created.projectId))
      .toMatchObject({ status: "paused", reason: "turn-cancelled" });
  });

  it("returns a completed snapshot for a Roadmap with no Nodes", async () => {
    const { ctx, client } = await host();
    const created = await client.createProject({
      name: "Empty", goal: "Nothing to run", workspaceRoot: await workspace(),
    });
    ctx.roadmaps.create({
      definition: { projectId: createProjectId(created.projectId), nodes: [], edges: [] },
      reason: "Approved",
    });

    const started = await client.autorun(created.projectId, "start");
    expect(started).toMatchObject({
      projectId: created.projectId,
      status: "completed",
      currentTarget: null,
      reason: "roadmap-complete",
    });
  });

  it("maps AutoRun control errors to stable HTTP failures", async () => {
    const { ctx, client } = await host();
    const created = await client.createProject({
      name: "Errors", goal: "Control errors", workspaceRoot: await workspace(),
    });

    await expect(client.autorun(created.projectId, "pause"))
      .rejects.toMatchObject({ code: "auto-run-not-found" });
    await expect(client.autorun(created.projectId, "start"))
      .rejects.toMatchObject({ code: "auto-run-unavailable" });
  });
});
