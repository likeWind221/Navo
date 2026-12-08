import { expect, it } from "vitest";
import { resourceQueryContract } from "../../../../shared/http/resource/query.js";
import { parseResourceQueryInput } from "../../../../shared/http/resource/query/validation.js";

it("rejects malformed query request and response shapes", () => {
  expect(() => parseResourceQueryInput({ projectId: "p", limit: 0 })).toThrow();
  expect(() => parseResourceQueryInput({ projectId: "p", limit: 101 })).toThrow();
  expect(() => parseResourceQueryInput({ projectId: "p", offset: -1 })).toThrow();
  expect(() => parseResourceQueryInput({ projectId: "p", unknown: true })).toThrow();
  expect(() => parseResourceQueryInput({ projectId: "p", query: "İ".repeat(256) })).toThrow();

  const input = parseResourceQueryInput({ projectId: "p" });
  const valid = { projectId: "p", query: "", folder: null, resources: [], nextOffset: null, changeToken: "{}" };
  const validator = resourceQueryContract.createOutputValidator!(input);
  expect(() => validator.end()).toThrow();
  expect(validator.parse(valid)).toEqual(valid);
  expect(() => validator.parse(valid)).toThrow();
  expect(() => resourceQueryContract.parseOutput({ ...valid, resources: [{}] })).toThrow();
});
