import { describe, expect, it } from "vitest";

import type { AgentTurnV2Event } from "../../../shared/http/content.js";
import type { RunEvent } from "../../../shared/http/run.js";
import { createProjectId, createSessionId, createToolCallId } from "../../../src/brand/index.js";
import { SUBMIT_REVIEW_TOOL_NAME } from "../../../src/tools/builtins/project/review.js";
import { modelResponse } from "../../helpers/runtime.js";
import type { ModelEvent } from "../../../src/llm/types.js";
import { host, seedRoadmap, workspace } from "./helpers.js";

const reply: readonly ModelEvent[] = [
  { type: "content-started", contentIndex: 0, contentType: "text" },
  { type: "content-delta", contentIndex: 0, contentType: "text", delta: "ok" },
  { type: "content-completed", contentIndex: 0, contentType: "text" },
  { type: "finished", reason: { kind: "stop" } },
];
const hang = {
  kind: "hang" as const,
  eventsBeforeHang: [
    { type: "content-started", contentIndex: 0, contentType: "text" },
    { type: "content-delta", contentIndex: 0, contentType: "text", delta: "working" },
  ] satisfies ModelEvent[],
};

async function collect(stream: AsyncIterable<AgentTurnV2Event>): Promise<AgentTurnV2Event[]> {
  const events: AgentTurnV2Event[] = [];
  for await (const event of stream) events.push(event);
  return events;
}

async function collectRun(stream: AsyncIterable<RunEvent>): Promise<AgentTurnV2Event[]> {
  const events: AgentTurnV2Event[] = [];
  for await (const event of stream) if (event.type === "turn") events.push(event.event);
  return events;
}

async function project(client: Awaited<ReturnType<typeof host>>["client"]) {
  return client.createProject({ name: "Run", goal: "Goal", workspaceRoot: await workspace() });
}

async function until(condition: () => boolean): Promise<void> {
  for (let index = 0; index < 200 && !condition(); index += 1) {
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  expect(condition()).toBe(true);
}

describe("HTTP project turns", () => {
  it("streams a Human-started Main Turn on the Project's Main Session", async () => {
    const { client } = await host([{ kind: "events", events: reply }]);
    const created = await project(client);
    const before = await client.getProject(created.projectId);

    const events = await collect(client.turn({
      projectId: created.projectId, requestId: "main-1", text: "Plan the work", target: { kind: "main" },
    }));
    expect(events[0]).toMatchObject({ type: "turn-started", sessionId: before.main.sessionId, requestId: "main-1" });
    expect(events.at(-1)?.type).toBe("turn-completed");
    expect((await client.getProject(created.projectId)).main.turnActive).toBe(false);
  });

  it("starts a Node first, then continues the same Node Session", async () => {
    const { ctx, client } = await host([{ kind: "events", events: reply }, { kind: "events", events: reply }]);
    const created = await project(client);
    const { first } = seedRoadmap(ctx, created.projectId);
    const target = { projectId: created.projectId, nodeId: first };
    const firstRun = await client.startNode({ ...target, requestId: "node-1", text: "Start" });
    const opening = await collectRun(client.followRun(firstRun.runId));
    const bound = ctx.nodes.get(first)?.sessionId;
    expect(bound).toBeDefined();
    expect(opening[0]).toMatchObject({ type: "turn-started", sessionId: bound });

    const nextRun = await client.startNode({ ...target, requestId: "node-2", text: "Continue" });
    const next = await collectRun(client.followRun(nextRun.runId));
    expect(next[0]).toMatchObject({ sessionId: bound, requestId: "node-2" });
    expect(next.at(-1)?.type).toBe("turn-completed");
    const node = (await client.getProject(created.projectId)).roadmap?.nodes[0];
    expect(node).toMatchObject({ status: "idle", hasSession: true, turnActive: false });
  });

  it("cancels only the target Turn and rejects a concurrent Turn on the same Node", async () => {
    const { ctx, client } = await host([hang]);
    const created = await project(client);
    const { first } = seedRoadmap(ctx, created.projectId);
    const target = { projectId: created.projectId, nodeId: first };
    const { runId } = await client.startNode({ ...target, requestId: "long", text: "Work" });
    const iterator = client.followRun(runId);
    expect((await iterator.next()).value).toMatchObject({ type: "status", status: "running" });
    expect((await iterator.next()).value).toMatchObject({ type: "turn", event: { type: "turn-started" } });
    await until(() => ctx.projectRuntime.isNodeActive(first));

    const working = await client.getProject(created.projectId);
    expect(working.roadmap?.nodes[0]).toMatchObject({
      status: "working", turnActive: true, actions: { run: false, complete: false, skip: false, rework: false, review: false },
    });
    await expect(client.startNode({ ...target, requestId: "again", text: "Again" }))
      .rejects.toMatchObject({ code: "node-unavailable" });

    await client.cancelRun(runId);
    expect((await collectRun(iterator)).at(-1)).toMatchObject({ type: "turn-cancelled" });
    await until(() => !ctx.projectRuntime.isNodeActive(first));
    expect(ctx.nodes.get(first)?.status).toBe("idle");
  });

  it("rejects Turns for archived Projects, unknown Nodes and locked Nodes", async () => {
    const { ctx, client } = await host();
    const created = await project(client);
    const { second } = seedRoadmap(ctx, created.projectId);
    const input = { projectId: created.projectId, requestId: "r", text: "Go" };
    await expect(client.startNode({ ...input, nodeId: "missing" })).rejects.toMatchObject({ code: "node-not-found" });
    await expect(client.startNode({ ...input, nodeId: second })).rejects.toMatchObject({ code: "node-unavailable" });
    ctx.projects.archive(createProjectId(created.projectId), "Paused");
    await expect(client.turn({ ...input, target: { kind: "main" } }).next())
      .rejects.toMatchObject({ code: "project-unavailable" });
  });
});

describe("Kernel Host Main review turn", () => {
  it("streams a Main review of an executed Node and exposes the recorded decision", async () => {
    const { ctx, client } = await host([
      { kind: "events", events: reply },
      modelResponse([{
        type: "tool-call", id: createToolCallId("decide"), name: SUBMIT_REVIEW_TOOL_NAME,
        arguments: JSON.stringify({ decision: "rework", reason: "No evidence was produced", feedback: "Produce the report" }),
      }], "tool-calls"),
      { kind: "events", events: reply },
    ]);
    const created = await project(client);
    const { first, second } = seedRoadmap(ctx, created.projectId);
    const { runId } = await client.startNode({
      projectId: created.projectId, nodeId: first, requestId: "work", text: "Work",
    });
    await collectRun(client.followRun(runId));
    const before = (await client.getProject(created.projectId)).roadmap?.nodes[0];
    expect(before).toMatchObject({ reviewPending: true, review: null, reworkCount: 0, actions: { review: true } });

    const events = await collect(client.turn({
      projectId: created.projectId, requestId: "review", text: "Please review", target: { kind: "review", nodeId: first },
    }));
    expect(events[0]).toMatchObject({ type: "turn-started", requestId: "review" });
    expect(events.at(-1)?.type).toBe("turn-completed");
    const after = (await client.getProject(created.projectId)).roadmap?.nodes[0];
    expect(after).toMatchObject({
      status: "idle", reviewPending: false, reworkCount: 1,
      review: { decision: "rework", reason: "No evidence was produced" },
      pendingFeedback: { requestedBy: "main", feedback: "Produce the report" },
    });
    await expect(client.turn({
      projectId: created.projectId, requestId: "locked", text: "Review", target: { kind: "review", nodeId: second },
    }).next()).rejects.toMatchObject({ code: "invalid-state" });
  });
});

describe("HTTP Node review", () => {
  it("confirms completion against the reviewed revision and unlocks the successor", async () => {
    const { ctx, client } = await host();
    const created = await project(client);
    const { first, second } = seedRoadmap(ctx, created.projectId);
    const revision = ctx.nodes.get(first)!.revision;
    const review = { projectId: created.projectId, nodeId: first, action: "complete" as const, reason: "Looks right" };

    await expect(client.review({ ...review, reviewedRevision: revision + 5 }))
      .rejects.toMatchObject({ code: "revision-conflict" });
    const completed = await client.review({ ...review, reviewedRevision: revision });
    expect(completed).toMatchObject({
      nodeId: first, status: "completing",
      confirmation: { confirmedBy: "human", reason: "Looks right", reviewedRevision: revision },
      actions: { run: false, complete: false, skip: false, rework: false, review: false },
    });
    const detail = await client.getProject(created.projectId);
    expect(detail.roadmap?.nodes.find(node => node.nodeId === second)?.status).toBe("idle");
  });

  it("skips a locked Node and refuses to complete it", async () => {
    const { ctx, client } = await host();
    const created = await project(client);
    const { second } = seedRoadmap(ctx, created.projectId);
    const reviewedRevision = ctx.nodes.get(second)!.revision;
    const review = { projectId: created.projectId, nodeId: second, reason: "Not needed", reviewedRevision };

    await expect(client.review({ ...review, action: "complete" })).rejects.toMatchObject({ code: "invalid-state" });
    expect(await client.review({ ...review, action: "skip" }))
      .toMatchObject({ status: "skipped", confirmation: { confirmedBy: "human" } });
  });

  it("shows a submitted Node and returns it for rework with Human feedback", async () => {
    const { ctx, client } = await host();
    const created = await project(client);
    const { first, second } = seedRoadmap(ctx, created.projectId);
    ctx.nodes.bindSession(first, createSessionId("session-first"));
    ctx.nodes.beginWork(first);
    ctx.nodes.signalCompletion(first, {
      summary: "Collected", resourceIds: [], remaining: ["Add 2024"],
      criteria: [{ criterion: "Done", satisfied: false, note: "2024 missing" }],
    });
    const reviewedRevision = ctx.nodes.endWork(first).revision;

    const detail = await client.getProject(created.projectId);
    expect(detail.roadmap?.nodes.find(node => node.nodeId === first)).toMatchObject({
      status: "submitted",
      actions: { run: false, complete: true, skip: true, rework: true, review: true },
      submission: { summary: "Collected", remaining: ["Add 2024"], criteria: [{ criterion: "Done", satisfied: false }] },
      pendingFeedback: null,
    });
    const review = { projectId: created.projectId, nodeId: first, action: "rework" as const, reason: "Add the 2024 data" };
    await expect(client.review({ ...review, reviewedRevision: reviewedRevision - 1 }))
      .rejects.toMatchObject({ code: "revision-conflict" });
    const reworked = await client.review({ ...review, reviewedRevision });
    expect(reworked).toMatchObject({
      status: "idle", submission: null, confirmation: null,
      actions: { run: true, complete: true, skip: true, rework: false, review: true },
      pendingFeedback: { requestedBy: "human", feedback: "Add the 2024 data", reviewedRevision },
    });
    await expect(client.review({ ...review, reviewedRevision: reworked.revision }))
      .rejects.toMatchObject({ code: "invalid-state" });
    expect(ctx.nodes.get(second)?.status).toBe("locked");
  });
});
