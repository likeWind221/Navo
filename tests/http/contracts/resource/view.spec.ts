import { describe, expect, it } from "vitest";

import { ValidationError } from "../../../../shared/http/errors.js";
import { parseResourceViewCopyInput } from "../../../../shared/http/resource/view.js";

describe("resource download input", () => {
  it("parses the scoped request", () => {
    const input = { projectId: "project-1", resourceId: "resource-1", expectedRevision: 2 } as const;
    expect(parseResourceViewCopyInput(input)).toEqual(input);
  });

  it("rejects extra fields and invalid revisions", () => {
    expect(() => parseResourceViewCopyInput({
      projectId: "project-1", resourceId: "resource-1", expectedRevision: 1, actor: "user",
    })).toThrow(ValidationError);
    expect(() => parseResourceViewCopyInput({
      projectId: "project-1", resourceId: "resource-1", expectedRevision: 0,
    })).toThrow(ValidationError);
  });
});
