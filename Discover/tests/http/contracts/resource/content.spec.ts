import { expect, it } from "vitest";

import { ValidationError } from "../../../../shared/http/errors.js";
import { resourceContentCancelContract, resourceContentRetryContract } from "../../../../shared/http/resource/content.js";

it("validates the content retry request and accepted result", () => {
  const input = { projectId: "project-1", resourceId: "resource-1", expectedRevision: 3 } as const;
  const result = {
    projectId: "project-1", resourceId: "resource-1", revision: 3, assetGeneration: 2,
    status: "accepted", contentStatus: "pending",
  } as const;
  expect(resourceContentRetryContract.parseInput(input)).toEqual(input);
  expect(resourceContentRetryContract.parseOutput(result)).toEqual(result);
});

it("rejects malformed input and non-accepted output states", () => {
  expect(() => resourceContentRetryContract.parseInput({
    projectId: "project-1", resourceId: "resource-1", expectedRevision: 3, expectedAssetGeneration: 2,
  })).toThrow(ValidationError);
  expect(() => resourceContentRetryContract.parseInput({
    projectId: "project-1", resourceId: "resource-1", expectedRevision: 0,
  })).toThrow(ValidationError);
  expect(() => resourceContentRetryContract.parseOutput({
    projectId: "project-1", resourceId: "resource-1", revision: 3, assetGeneration: 2,
    status: "ready", contentStatus: "ready",
  })).toThrow(ValidationError);
});

it("validates targeted cancellation results", () => {
  const input = { projectId: "project-1", resourceId: "resource-1", expectedRevision: 3 } as const;
  expect(resourceContentCancelContract.parseInput(input)).toEqual(input);
  expect(resourceContentCancelContract.parseOutput({
    projectId: "project-1", resourceId: "resource-1", revision: 3, assetGeneration: 2, status: "requested",
  })).toMatchObject({ status: "requested" });
  expect(resourceContentCancelContract.parseOutput({
    projectId: "project-1", resourceId: "resource-1", revision: 3, assetGeneration: 2, status: "not-active",
  })).toMatchObject({ status: "not-active" });
  expect(() => resourceContentCancelContract.parseInput({
    projectId: "project-1", resourceId: "resource-1", expectedRevision: 3, assetGeneration: 2,
  })).toThrow(ValidationError);
});
