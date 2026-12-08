import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { fixture } from "../../resource/assets/helpers.js";
import { cleanup as cleanupGraph, fixture as graphFixture, publish as publishGraph } from "../../resource/graph/fixture.js";
import { resourceHost } from "./helpers.js";

afterEach(cleanupGraph);

it("reports only User-visible current Graph facts and preserves requested order", async () => {
  const { ctx, project, root } = await fixture();
  await writeFile(join(root, "graph.md"), "graph source", "utf8");
  const resource = await ctx.resources.publish({ projectId: project.id, owner: { kind: "main" }, sourceRef: "graph.md",
    name: "Graph", description: "Graph", type: "text/markdown" });
  await ctx.content.idle();
  const result = await resourceHost(ctx).json(project.id, "POST", "/graph/status", { resourceIds: ["missing", resource.id] });
  expect(result).toMatchObject({
    projectId: project.id, configured: false,
    resources: [
      { resourceId: "missing", status: "unavailable", assetGeneration: null, readable: false },
      { resourceId: resource.id, status: "absent", assetGeneration: resource.assetGeneration, readable: false },
    ],
  });
});

it("exposes a current active Graph build without exposing graph entities", async () => {
  const { ctx, project, workspace } = await graphFixture();
  const resource = await publishGraph(ctx, project.id, workspace);
  const result = await resourceHost(ctx).json(project.id, "POST", "/graph/status", { resourceIds: [resource.id] });
  expect(result).toMatchObject({
    configured: true,
    resources: [{ resourceId: resource.id, status: "active", assetGeneration: resource.assetGeneration, readable: true, errorCode: null }],
  });
  expect(result).not.toHaveProperty("entities");
});
