import { ValidationError } from "../../../shared/http/errors.js";
import { describe, expect, it } from "vitest";

import {
  PROJECT_MAILBOX_PAGE_MAX,
  PROJECT_GOAL_MAX_CHARS,
  PROJECT_NAME_MAX_CHARS,
  projectCreateContract,
  projectFollowContract,
  projectGetContract,
  projectListContract,
  projectMailboxContract,
  projectNodeReviewContract,
  projectResourcesContract,
  projectTurnContract,
} from "../../../shared/http/project.js";
import type { NodeV1, ProjectSummaryV1 } from "../../../shared/http/project.js";

const summary: ProjectSummaryV1 = {
  projectId: "p", name: "Paper", goal: "Survey", workspaceRoot: "D:/work",
  status: "active", revision: 1, createdAt: "2026-10-07T00:00:00.000Z",
};
const node: NodeV1 = {
  nodeId: "n", revision: 1, requirement: "required", status: "idle",
  title: "Collect", description: "", acceptanceCriteria: ["Done"],
  hasSession: false, turnActive: false, actions: { run: true, complete: true, skip: true, rework: false, review: true }, confirmation: null,
  submission: null, pendingFeedback: null, review: null, reworkCount: 0, reviewPending: false,
};
const submitted: NodeV1 = {
  ...node, status: "submitted", revision: 5, hasSession: true,
  actions: { run: false, complete: true, skip: true, rework: true, review: true },
  submission: {
    summary: "Collected sources", resourceIds: ["r1"], remaining: [],
    criteria: [{ criterion: "Done", satisfied: true, note: "See r1" }],
    submittedAt: "2026-10-15T00:00:00.000Z",
  },
};
const detail = {
  project: summary,
  main: { sessionId: "s", turnActive: false },
  roadmap: { revision: 1, nodes: [node], edges: [{ from: "n", to: "m" }] },
};

describe("F9.9a project contract", () => {
  it("validates inputs strictly", () => {
    expect(projectListContract.parseInput({})).toEqual({});
    expect(projectCreateContract.parseInput({ name: "Paper", goal: "Survey", workspaceRoot: "D:/work" }))
      .toEqual({ name: "Paper", goal: "Survey", workspaceRoot: "D:/work" });
    expect(projectCreateContract.parseInput({ name: "Paper", goal: null, workspaceRoot: "D:/work" }))
      .toEqual({ name: "Paper", goal: null, workspaceRoot: "D:/work" });
    expect(projectMailboxContract.parseInput({ projectId: "p", afterSequence: null, limit: 1 }))
      .toEqual({ projectId: "p", afterSequence: null, limit: 1 });
    for (const [method, value] of [
      [projectListContract, { extra: true }],
      [projectCreateContract, { name: "Paper", goal: "Survey" }],
      [projectCreateContract, { name: "  ", goal: "Survey", workspaceRoot: "D:/work" }],
      [projectCreateContract, { name: "Paper", goal: " \t ", workspaceRoot: "D:/work" }],
      [projectCreateContract, { name: "Paper", goal: "x".repeat(PROJECT_GOAL_MAX_CHARS + 1), workspaceRoot: "D:/work" }],
      [projectCreateContract, { name: "Paper", goal: undefined, workspaceRoot: "D:/work" }],
      [projectCreateContract, { name: "x".repeat(PROJECT_NAME_MAX_CHARS + 1), goal: "Survey", workspaceRoot: "D:/work" }],
      [projectGetContract, { projectId: "" }],
      [projectMailboxContract, { projectId: "p", limit: 1 }],
      [projectMailboxContract, { projectId: "p", afterSequence: -1, limit: 1 }],
      [projectMailboxContract, { projectId: "p", afterSequence: null, limit: PROJECT_MAILBOX_PAGE_MAX + 1 }],
    ] as const) {
      expect(() => method.parseInput(value)).toThrow(ValidationError);
    }
  });

  it("accepts the documented outputs and rejects extra or inconsistent fields", () => {
    expect(projectGetContract.parseOutput(detail)).toEqual(detail);
    expect(projectGetContract.parseOutput({ ...detail, roadmap: null })).toEqual({ ...detail, roadmap: null });
    expect(projectListContract.parseOutput({ projects: [{ ...summary, workspaceRoot: null }] }).projects[0]?.workspaceRoot)
      .toBeNull();
    expect(projectListContract.parseOutput({ projects: [{ ...summary, goal: null }] }).projects[0]?.goal)
      .toBeNull();
    for (const candidate of [
      { ...detail, project: { ...summary, goal: "" } },
      { ...detail, extra: 1 },
      { ...detail, project: { ...summary, status: "deleted" } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, kind: "work" }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, controlPurpose: null }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, status: "done" }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, actions: { run: true } }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, submission: undefined }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...submitted, submission: { ...submitted.submission, summary: " " } }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...submitted, submission: { ...submitted.submission, criteria: [{ criterion: "Done", satisfied: "yes", note: "n" }] } }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, pendingFeedback: { requestedBy: "human", feedback: "Fix", reviewedRevision: 2 } }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, review: { decision: "approve", reason: "x", turnId: null, reviewedRevision: 1, reviewedAt: summary.createdAt } }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, reworkCount: -1 }] } },
      { ...detail, roadmap: { ...detail.roadmap, nodes: [{ ...node, reviewPending: "yes" }] } },
    ]) {
      expect(() => projectGetContract.parseOutput(candidate)).toThrow(ValidationError);
    }
    const message = {
      messageId: "m", sequence: 1, timestamp: summary.createdAt,
      sender: { kind: "node", nodeId: "n" }, recipient: { kind: "main" }, body: "hi",
    };
    expect(projectMailboxContract.parseOutput({ messages: [message], nextSequence: null }).messages).toHaveLength(1);
    expect(() => projectMailboxContract.parseOutput({ messages: [{ ...message, recipient: { kind: "node" } }], nextSequence: null }))
      .toThrow(ValidationError);
    const resource = {
      resourceId: "r", owner: { kind: "main" }, name: "Report", description: "", type: "text/markdown",
      entryRef: "assets/r/report.md", access: { kind: "shared", nodeIds: ["n"] }, revision: 1,
      createdAt: summary.createdAt, updatedAt: summary.createdAt,
    };
    expect(projectResourcesContract.parseOutput({ resources: [resource] }).resources[0]?.access)
      .toEqual({ kind: "shared", nodeIds: ["n"] });
    expect(() => projectResourcesContract.parseOutput({ resources: [{ ...resource, access: { kind: "project" } }] }))
      .toThrow(ValidationError);
  });

  it("requires exactly one result item", () => {
    const empty = projectListContract.createOutputValidator!({});
    expect(() => empty.end()).toThrow(ValidationError);
    const twice = projectListContract.createOutputValidator!({});
    twice.parse({ projects: [] });
    expect(() => twice.parse({ projects: [] })).toThrow(ValidationError);
  });

  it("validates Human turn and review inputs", () => {
    const turn = { projectId: "p", requestId: "r", text: "Go", target: { kind: "node", nodeId: "n" } };
    expect(projectTurnContract.parseInput(turn)).toEqual(turn);
    expect(projectTurnContract.parseInput({ ...turn, target: { kind: "main" } }).target).toEqual({ kind: "main" });
    for (const candidate of [
      { ...turn, target: { kind: "main", nodeId: "n" } },
      { ...turn, target: { kind: "node" } },
      { ...turn, text: " " },
      { ...turn, sessionId: "s" },
    ]) {
      expect(() => projectTurnContract.parseInput(candidate)).toThrow(ValidationError);
    }
    const review = { projectId: "p", nodeId: "n", action: "skip", reason: "Not needed", reviewedRevision: 2 };
    expect(projectNodeReviewContract.parseInput(review)).toEqual(review);
    for (const candidate of [
      { ...review, action: "delete" }, { ...review, reason: "" }, { ...review, reviewedRevision: 0 },
      { ...review, confirmedBy: "someone" },
    ]) {
      expect(() => projectNodeReviewContract.parseInput(candidate)).toThrow(ValidationError);
    }
    expect(projectNodeReviewContract.parseOutput(node)).toEqual(node);
    const target = { projectId: "p", requestId: "r", text: "Review it", target: { kind: "review", nodeId: "n" } };
    expect(projectTurnContract.parseInput(target)).toEqual(target);
    for (const candidate of [
      { ...target, target: { kind: "review" } },
      { ...target, target: { kind: "review", nodeId: "n", extra: 1 } },
    ]) {
      expect(() => projectTurnContract.parseInput(candidate)).toThrow(ValidationError);
    }
    const rework = { ...review, action: "rework", reason: "Add the 2024 data" };
    expect(projectNodeReviewContract.parseInput(rework)).toEqual(rework);
    expect(projectNodeReviewContract.parseOutput(submitted)).toEqual(submitted);
    const reworked: NodeV1 = {
      ...node, revision: 6, hasSession: true, actions: { run: true, complete: true, skip: true, rework: false, review: false },
      pendingFeedback: { requestedBy: "human", feedback: "Add the 2024 data", reviewedRevision: 5, requestedAt: "2026-10-15T01:00:00.000Z" },
    };
    expect(projectNodeReviewContract.parseOutput(reworked)).toEqual(reworked);
    const reviewed: NodeV1 = {
      ...node, reworkCount: 1, reviewPending: false,
      review: { decision: "rework", reason: "Checked r1", turnId: "t1", reviewedRevision: 5, reviewedAt: "2026-10-15T02:00:00.000Z" },
    };
    expect(projectNodeReviewContract.parseOutput(reviewed)).toEqual(reviewed);
    expect(projectNodeReviewContract.parseOutput({ ...reviewed, review: { ...reviewed.review, turnId: null } }).review?.turnId).toBeNull();
  });

  it("adopts the Session announced by the first turn event and then enforces it", () => {
    const input = { projectId: "p", requestId: "r", text: "Go", target: { kind: "main" as const } };
    const started = { type: "turn-started", sessionId: "main-session", requestId: "r", turnId: "t" };
    const validator = projectTurnContract.createOutputValidator!(input);
    expect(validator.parse(started)).toEqual(started);
    expect(() => validator.parse({ ...started, type: "turn-cancelled", sessionId: "other" })).toThrow(ValidationError);
    expect(() => projectTurnContract.createOutputValidator!(input).end()).toThrow(ValidationError);
    expect(() => projectTurnContract.createOutputValidator!(input).parse({ ...started, requestId: "x" })).toThrow(ValidationError);
  });
  it("accepts repeated follow frames after a required baseline", () => {
    const frame = { detail, mailboxSequence: 0, resourceRevision: 0 };
    const validator = projectFollowContract.createOutputValidator!({ projectId: "p" });
    expect(validator.parse(frame)).toEqual(frame);
    expect(validator.parse({ ...frame, mailboxSequence: 3 }).mailboxSequence).toBe(3);
    expect(() => validator.end()).not.toThrow();
    expect(() => projectFollowContract.createOutputValidator!({ projectId: "p" }).end()).toThrow(ValidationError);
    expect(() => projectFollowContract.parseOutput({ ...frame, resourceRevision: -1 })).toThrow(ValidationError);
    expect(() => projectFollowContract.parseOutput({ detail })).toThrow(ValidationError);
  });
});
