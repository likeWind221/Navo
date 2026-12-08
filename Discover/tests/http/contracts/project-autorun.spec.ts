import { describe, expect, it } from "vitest";

import {
  projectAutoRunGetContract,
  projectAutoRunPauseContract,
  projectAutoRunResumeContract,
  projectAutoRunStartContract,
} from "../../../shared/http/project.js";
import { ValidationError } from "../../../shared/http/errors.js";

const snapshot = {
  runId: "run-1",
  projectId: "project-1",
  status: "paused",
  nodeTurns: 3,
  mainTurns: 1,
  currentTarget: { kind: "node", nodeId: "node-1" },
  reason: "human-paused",
} as const;

describe("F11.3 AutoRun HTTP contract", () => {
  it("uses versioned method names and shared ProjectRef input", () => {

    expect(projectAutoRunStartContract.parseInput({ projectId: "project-1" }))
      .toEqual({ projectId: "project-1" });
  });

  it("strictly validates AutoRun snapshots", () => {
    expect(projectAutoRunPauseContract.parseOutput(snapshot)).toEqual(snapshot);
    expect(projectAutoRunGetContract.parseOutput(null)).toBeNull();

    expect(() => projectAutoRunStartContract.parseOutput({
      ...snapshot,
      unexpected: true,
    })).toThrow(ValidationError);

    expect(() => projectAutoRunStartContract.parseOutput({
      ...snapshot,
      currentTarget: { kind: "node" },
    })).toThrow(ValidationError);
  });

  it("accepts a main target and null stop reason", () => {
    expect(projectAutoRunGetContract.parseOutput({
      ...snapshot,
      status: "running",
      currentTarget: { kind: "main" },
      reason: null,
    })).toMatchObject({
      status: "running",
      currentTarget: { kind: "main" },
      reason: null,
    });
  });
});
