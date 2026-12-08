import { expect, it } from "vitest";
import { projectAutoRunFollowContract } from "../../../shared/http/project/autorun.js";

const snapshot = { runId: "run", projectId: "project", status: "running" as const,
  nodeTurns: 0, mainTurns: 0, currentTarget: null, reason: null };

it("requires a baseline and validates run, target and late-turn identity", () => {
  const input = projectAutoRunFollowContract.parseInput({ projectId: "project" });
  const validator = projectAutoRunFollowContract.createOutputValidator!(input);
  const baseline = { type: "snapshot" as const, snapshot: null };
  validator.parse(baseline);
  validator.parse({ type: "run-started", snapshot });
  validator.parse({ type: "target-started", runId: "run", target: { kind: "node", nodeId: "node" } });
  validator.parse({ type: "turn-baseline", runId: "run", target: { kind: "node", nodeId: "node" },
    sessionId: "session", turnId: "turn" });
  validator.parse({ type: "turn-event", runId: "run", target: { kind: "node", nodeId: "node" }, event: {
    type: "content-delta", sessionId: "session", requestId: "request", turnId: "turn", stepId: "step",
    messageId: "message", contentIndex: 0, delta: "partial",
  } });
  validator.parse({ type: "turn-event", runId: "run", target: { kind: "node", nodeId: "node" }, event: {
    type: "turn-cancelled", sessionId: "session", requestId: "request", turnId: "turn",
  } });
  validator.end();
  const invalidOrder = projectAutoRunFollowContract.createOutputValidator!(input);
  expect(() => invalidOrder.parse({ type: "target-started", runId: "run", target: { kind: "main" } })).toThrow();
});

it("rejects crossed run or target identities", () => {
  const input = projectAutoRunFollowContract.parseInput({ projectId: "project" });
  const validator = projectAutoRunFollowContract.createOutputValidator!(input);
  validator.parse({ type: "snapshot", snapshot });
  expect(() => validator.parse({ type: "pause-requested", runId: "other" })).toThrow();
  expect(() => projectAutoRunFollowContract.parseOutput({ type: "snapshot", snapshot, extra: true })).toThrow();
  const wrongProject = projectAutoRunFollowContract.createOutputValidator!(input);
  expect(() => wrongProject.parse({ type: "snapshot", snapshot: { ...snapshot, projectId: "other" } })).toThrow();
  const duplicate = projectAutoRunFollowContract.createOutputValidator!(input);
  duplicate.parse({ type: "snapshot", snapshot: null });
  duplicate.parse({ type: "run-started", snapshot });
  expect(() => duplicate.parse({ type: "run-started", snapshot: { ...snapshot, runId: "run-2" } })).toThrow();
  const transitions = projectAutoRunFollowContract.createOutputValidator!(input);
  transitions.parse({ type: "snapshot", snapshot: null });
  transitions.parse({ type: "run-started", snapshot });
  expect(() => transitions.parse({ type: "snapshot", snapshot: { ...snapshot, currentTarget: { kind: "node", nodeId: "node" } } })).toThrow();
  transitions.parse({ type: "target-started", runId: "run", target: { kind: "node", nodeId: "node" } });
  transitions.parse({ type: "turn-event", runId: "run", target: { kind: "node", nodeId: "node" }, event: {
    type: "turn-started", sessionId: "session", requestId: "request", turnId: "turn",
  } });
  expect(() => transitions.parse({ type: "snapshot", snapshot: { ...snapshot, status: "paused", currentTarget: { kind: "node", nodeId: "node" } } })).toThrow();
  const paused = projectAutoRunFollowContract.createOutputValidator!(input);
  paused.parse({ type: "snapshot", snapshot: { ...snapshot, status: "paused" } });
  expect(() => paused.parse({ type: "target-started", runId: "run", target: { kind: "main" } })).toThrow();
});
