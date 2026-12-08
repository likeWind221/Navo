import { readFile, rm, rmdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";

import { fixture } from "../../resource/assets/helpers.js";
import { resourceHost } from "./helpers.js";

it("downloads the selected resource revision with a filename and no temporary path", async () => {
  const { ctx, project, input, root } = await fixture();
  const host = resourceHost(ctx);
  const resource = await ctx.resources.publish(input);
  const url = `/${resource.id}/view-copy`;
  const original = await host.request(project.id, "POST", url, { expectedRevision: resource.revision });
  expect(original.statusCode).toBe(200);
  expect(original.headers["content-type"]).toContain("application/octet-stream");
  expect(original.headers["content-disposition"]).toBe(`attachment; filename*=UTF-8''${resource.name}`);
  expect(original.body).toBe("generation one");

  const replacement = join(root, "replacement.md");
  await writeFile(replacement, "generation two");
  const current = await ctx.userResources.replace({
    projectId: project.id, resourceId: resource.id,
    expectedRevision: resource.revision, operationId: "view-copy-replace",
  }, replacement);
  expect((await host.request(project.id, "POST", url, { expectedRevision: current.revision })).body).toBe("generation two");
  expect(original.body).toBe("generation one");
});

it("enforces current revision and project ownership", async () => {
  const { ctx, project, input } = await fixture();
  const host = resourceHost(ctx);
  const resource = await ctx.resources.publish(input);
  const url = `/${resource.id}/view-copy`;
  ctx.resources.update({ projectId: project.id, resourceId: resource.id, actor: { kind: "main" },
    expectedRevision: resource.revision, changes: { description: "changed" } });
  await expect(host.json(project.id, "POST", url, { expectedRevision: resource.revision }))
    .rejects.toMatchObject({ status: 409, code: "revision-conflict" });

  const other = ctx.projects.create({ name: "Other", goal: null });
  await expect(host.json(other.id, "POST", url, { expectedRevision: 2 }))
    .rejects.toMatchObject({ status: 404, code: "resource-unavailable" });
  const denied = resourceHost(ctx, id => id === other.id);
  expect((await denied.request(project.id, "POST", url, { expectedRevision: 2 })).statusCode).toBe(403);
});

it("keeps a domain view copy independent from changes to the asset", async () => {
  const { ctx, project, input, workspace } = await fixture();
  const resource = await ctx.resources.publish(input);
  const payload = { projectId: project.id, resourceId: resource.id, expectedRevision: resource.revision };
  const copy = await ctx.userResources.createViewCopy(payload, new AbortController().signal);
  try {
    const sourcePath = join(workspace.assetsRoot, String(resource.id), resource.entryRef);
    expect(copy).toMatchObject({
      projectId: project.id, resourceId: resource.id, revision: resource.revision, assetGeneration: resource.assetGeneration,
    });
    expect(copy.copyPath).not.toBe(sourcePath);
    await writeFile(copy.copyPath, "edited outside Navo");
    expect(await readFile(sourcePath, "utf8")).toBe("generation one");
    await expect(ctx.userResources.createViewCopy(payload, AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
    await ctx.userResources.delete({ ...payload, operationId: "view-copy-delete" });
    expect(await readFile(copy.copyPath, "utf8")).toBe("edited outside Navo");
  } finally {
    await rm(copy.copyPath, { force: true });
    await rmdir(dirname(copy.copyPath));
  }
});
