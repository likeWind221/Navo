import { expect, it } from "vitest";
import { resourceGraphStatusContract } from "../../../../shared/http/resource/graph.js";

it("validates the bounded Graph status request and output contract", () => {
  expect(resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: ["r1", "r2"] }))
    .toEqual({ projectId: "p", resourceIds: ["r1", "r2"] });
  expect(() => resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: [" "] })).toThrow();
  expect(() => resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: [] })).toThrow();
  expect(() => resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: ["r1", "r1"] })).toThrow();
  expect(() => resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: ["r1"], extra: true })).toThrow();

  const valid = { projectId: "p", configured: false, resources: [
    { resourceId: "r1", status: "unavailable", assetGeneration: null, errorCode: null, readable: false },
  ] as const };
  expect(resourceGraphStatusContract.parseOutput(valid)).toEqual(valid);
  expect(() => resourceGraphStatusContract.parseOutput({ ...valid, resources: [{ ...valid.resources[0], status: "unknown" }] })).toThrow();
  expect(() => resourceGraphStatusContract.parseOutput({ ...valid, resources: [{ ...valid.resources[0], readable: true }] })).toThrow();
  expect(() => resourceGraphStatusContract.parseOutput({ ...valid, resources: [{ ...valid.resources[0], status: "failed", assetGeneration: 1, errorCode: null }] })).not.toThrow();
  expect(() => resourceGraphStatusContract.parseOutput({ ...valid, resources: [{ ...valid.resources[0], status: "active", assetGeneration: 1, readable: false }] })).toThrow();
  expect(() => resourceGraphStatusContract.parseOutput({ ...valid, extra: true })).toThrow();
  const validator = resourceGraphStatusContract.createOutputValidator!(resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: ["r1"] }));
  expect(() => validator.end()).toThrow();
  validator.parse(valid);
  expect(() => validator.parse(valid)).toThrow();
  const scoped = resourceGraphStatusContract.createOutputValidator!(resourceGraphStatusContract.parseInput({ projectId: "p", resourceIds: ["r1"] }));
  expect(() => scoped.parse({ ...valid, resources: [{ ...valid.resources[0], resourceId: "r2" }] })).toThrow();
});
