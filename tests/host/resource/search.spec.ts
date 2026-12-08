import { expect, it, vi } from "vitest";
import { ResourceError } from "../../../src/resource/errors.js";
import { fixture } from "../../resource/assets/helpers.js";
import { resourceHost } from "./helpers.js";

it("registers and serves the User semantic search contract", async () => {
  const { ctx, project } = await fixture();
  const result = await resourceHost(ctx).json(project.id, "POST", "/search", { query: "q" });
  expect(result).toMatchObject({ status: "no-results", projectId: project.id });
});

it("preserves search lifecycle failure codes across the HTTP boundary", async () => {
  const { ctx, project } = await fixture();
  const search = vi.spyOn(ctx.userResources, "search");
  const host = resourceHost(ctx);
  for (const code of ["search-expired", "search-changed"] as const) {
    search.mockRejectedValueOnce(new ResourceError(code, code));
    await expect(host.json(project.id, "POST", "/search", { query: "q" })).rejects.toMatchObject({ status: 409, code });
  }
});
