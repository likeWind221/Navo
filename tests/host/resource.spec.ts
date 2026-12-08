import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { parseLibraryItem, parseLibrarySnapshot, parseUserImportItem } from "../../shared/http/resource/validation.js";
import { createResourceId } from "../../src/brand/index.js";
import { fixture } from "../resource/assets/helpers.js";
import { resourceHost } from "./resource/helpers.js";

it("exposes library management through HTTP without bypassing the user service", async () => {
  const { ctx, path, project } = await fixture();
  const host = resourceHost(ctx);
  expect(await host.json(project.id, "POST", "/folders", { path: "papers" }))
    .toEqual({ path: "papers", explicit: true });

  const source = join(dirname(path), "selected.md");
  await writeFile(source, "# selected\n");
  const imported = parseUserImportItem((await host.events(project.id, "/imports", {
    requestId: "host_import", sources: [{ kind: "file", path: source }],
  }))[0]);
  expect(imported).toMatchObject({ status: "saved", libraryPath: "selected.md" });
  if (imported.status !== "saved") throw new Error("Expected an imported resource.");
  const resourceId = imported.resourceId;

  const updated = parseLibraryItem(await host.json(project.id, "PATCH", `/${resourceId}`, {
    expectedRevision: 1, name: "renamed.md", folder: "papers", description: "Evidence",
  }));
  expect(updated).toMatchObject({ revision: 3, libraryPath: "papers/renamed.md", description: "Evidence" });
  await expect(host.json(project.id, "PATCH", `/${resourceId}`, { expectedRevision: 1, description: "stale" }))
    .rejects.toMatchObject({ status: 409, code: "revision-conflict" });

  const replacement = join(dirname(path), "replacement.bin");
  await writeFile(replacement, Buffer.from([0, 1, 2, 3]));
  const replaced = parseLibraryItem(await host.json(project.id, "POST", `/${resourceId}/replace`, {
    expectedRevision: updated.revision, operationId: "host_replace", sourcePath: replacement,
  }));
  expect(replaced).toMatchObject({ revision: 4, assetGeneration: 2, owner: { kind: "user" },
    libraryPath: "papers/renamed.md" });

  const browse = parseLibrarySnapshot(await host.json(project.id, "GET", "?path=papers"));
  expect(browse.resources.map(resource => resource.resourceId)).toEqual([resourceId]);
  expect(await host.json(project.id, "POST", "/folders/delete", {
    path: "papers", recursive: false, operationId: "host_folder_check",
  })).toMatchObject({ status: "confirmation-required" });

  expect(await host.json(project.id, "POST", `/${resourceId}/delete`, {
    expectedRevision: replaced.revision, operationId: "host_delete",
  }))
    .toEqual({ resourceId, deleted: true });
  expect(await host.json(project.id, "POST", "/folders/delete", {
    path: "papers", recursive: true, operationId: "host_folder_delete",
  })).toMatchObject({ status: "deleted" });
});

it("follows library and content status changes and ends on cancellation", async () => {
  const { ctx, path, project } = await fixture();
  const host = resourceHost(ctx);
  const sourceRoot = join(dirname(path), "follow-source");
  await mkdir(sourceRoot);
  const source = join(sourceRoot, "note.unknown");
  await writeFile(source, "content");
  const imported = parseUserImportItem((await host.events(project.id, "/imports", {
    requestId: "follow_import", sources: [{ kind: "file", path: source }],
  }))[0]);
  if (imported.status !== "saved") throw new Error("Expected an imported resource.");
  const resourceId = imported.resourceId;
  await ctx.content.idle();

  const controller = new AbortController();
  const iterator = host.follow(project.id, null, controller.signal);
  try {
    const baseline = (await iterator.next()).value!;
    expect(baseline.resources[0]?.content?.status).toBe("metadata_only");
    ctx.content.retry(project.id, createResourceId(resourceId));
    const pending = (await iterator.next()).value!;
    expect(["pending", "processing"]).toContain(pending.resources[0]?.content?.status);
    await ctx.content.idle();
    let final = pending;
    for (let index = 0; index < 3 && final.resources[0]?.content?.status !== "metadata_only"; index += 1) {
      final = (await iterator.next()).value!;
    }
    expect(final.resources[0]?.content?.status).toBe("metadata_only");
  } finally {
    controller.abort();
  }
  await expect(iterator.next()).rejects.toMatchObject({ name: "AbortError" });
});
