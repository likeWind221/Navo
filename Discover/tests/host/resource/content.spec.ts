import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, it, vi } from "vitest";

import { UserResourceService } from "../../../src/resource/user.js";
import { ContentError } from "../../../src/resource/content/errors.js";
import { fixture, ready } from "../../resource/content/fixture.js";
import { resourceHost } from "./helpers.js";

it("cancels the matching active task and follow reports failed cancellation", async () => {
  const entered = Promise.withResolvers<void>();
  const extract = vi.fn(async (_path: string, signal: AbortSignal) => {
    entered.resolve();
    await new Promise<void>(resolve => signal.addEventListener("abort", () => resolve(), { once: true }));
    signal.throwIfAborted();
    return ready();
  });
  const { ctx, project, resource } = await fixture({ extractor: extract });
  ctx.userResources = new UserResourceService(ctx);
  ctx.content.start();
  await entered.promise;
  const host = resourceHost(ctx);
  const controller = new AbortController();
  const iterator = host.follow(project.id, null, controller.signal);
  const baseline = (await iterator.next()).value!;
  expect(baseline.resources[0]?.content?.status).toBe("processing");

  await expect(cancel(host, { projectId: project.id, resourceId: resource.id, expectedRevision: resource.revision }))
    .resolves.toMatchObject({ status: "requested", assetGeneration: resource.assetGeneration });
  const cancelled = (await iterator.next()).value!;
  expect(cancelled.resources[0]?.content).toMatchObject({ status: "failed", errorCode: "cancelled" });
  await ctx.content.idle();
  expect(ctx.content.status(project.id, resource.id)).toMatchObject({ status: "failed", error_code: "cancelled" });
  controller.abort();
  await iterator.return(undefined);
});

it("does not cancel a pending or wrong-revision task", async () => {
  const entered = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const extract = vi.fn(async (_path: string, signal: AbortSignal) => {
    entered.resolve();
    await Promise.race([release.promise, new Promise<void>(resolve => signal.addEventListener("abort", () => resolve(), { once: true }))]);
    signal.throwIfAborted();
    return ready();
  });
  const { ctx, project, resource, root, input } = await fixture({ extractor: extract });
  ctx.userResources = new UserResourceService(ctx);
  await writeFile(join(root, "second.md"), "second");
  const second = await ctx.resources.publish({ ...input, sourceRef: "second.md", name: "Second" });
  ctx.content.start();
  await entered.promise;
  const host = resourceHost(ctx);

  await expect(cancel(host, { projectId: project.id, resourceId: second.id, expectedRevision: second.revision }))
    .resolves.toMatchObject({ status: "not-active" });
  expect(ctx.content.status(project.id, second.id)?.status).toBe("pending");
  await expect(cancel(host, { projectId: project.id, resourceId: resource.id, expectedRevision: resource.revision + 1 }))
    .rejects.toMatchObject({ code: "revision-conflict" });
  expect(ctx.content.status(project.id, resource.id)?.status).toBe("processing");

  release.resolve();
  await ctx.content.idle();
});

it("accepts a failed retry, emits follow updates, and reports the real terminal result", async () => {
  const extract = vi.fn(async () => {
    if (extract.mock.calls.length === 1) throw new ContentError("empty_content");
    return ready("recovered");
  });
  const { ctx, project, resource } = await fixture({ extractor: extract });
  ctx.userResources = new UserResourceService(ctx);
  ctx.content.start();
  await ctx.content.idle();
  expect(ctx.content.status(project.id, resource.id)).toMatchObject({ status: "failed", error_code: "empty_content" });

  const host = resourceHost(ctx);
  const controller = new AbortController();
  const iterator = host.follow(project.id, null, controller.signal);
  const baseline = (await iterator.next()).value!;
  expect(baseline.resources[0]?.content?.status).toBe("failed");

  const accepted = await retry(host, {
    projectId: project.id, resourceId: resource.id, expectedRevision: resource.revision,
  });
  expect(accepted).toMatchObject({ projectId: project.id, resourceId: resource.id,
    revision: resource.revision, assetGeneration: resource.assetGeneration,
    status: "accepted", contentStatus: "pending" });
  const queued = (await iterator.next()).value!;
  expect(["pending", "processing"]).toContain(queued.resources[0]?.content?.status);

  await ctx.content.idle();
  let final = (await iterator.next()).value!;
  for (let index = 0; index < 3 && final.resources[0]?.content?.status !== "ready"; index += 1) {
    final = (await iterator.next()).value!;
  }
  expect(final.resources[0]?.content?.status).toBe("ready");
  expect(ctx.content.read(project.id, resource.id)?.body).toBe("recovered");
  expect(extract).toHaveBeenCalledTimes(2);
  controller.abort();
  await iterator.return(undefined);
});

it("rejects retries for a non-failed current content state", async () => {
  const { ctx, project, resource } = await fixture({ extractor: async () => ready() });
  ctx.userResources = new UserResourceService(ctx);
  ctx.content.start();
  await ctx.content.idle();
  const host = resourceHost(ctx);

  await expect(retry(host, { projectId: project.id, resourceId: resource.id, expectedRevision: resource.revision }))
    .rejects.toMatchObject({ code: "operation-conflict", message: expect.stringContaining("ready") });
});

it("persists a failed terminal result when explicit retry fails again", async () => {
  const extract = vi.fn(async () => { throw new ContentError("empty_content"); });
  const { ctx, project, resource } = await fixture({ extractor: extract });
  ctx.userResources = new UserResourceService(ctx);
  ctx.content.start();
  await ctx.content.idle();
  const host = resourceHost(ctx);
  await expect(retry(host, { projectId: project.id, resourceId: resource.id, expectedRevision: resource.revision }))
    .resolves.toMatchObject({ status: "accepted", contentStatus: "pending" });
  await ctx.content.idle();
  expect(ctx.content.status(project.id, resource.id)).toMatchObject({
    status: "failed", error_code: "empty_content", body: null,
  });
  expect(extract).toHaveBeenCalledTimes(2);
});

it("distinguishes stale revision, replacement, and deletion before retry", async () => {
  const stale = await failedFixture();
  const staleHost = resourceHost(stale.ctx);
  const staleRevision = stale.resource.revision;
  stale.ctx.resources.update({ projectId: stale.project.id, resourceId: stale.resource.id,
    actor: { kind: "main" }, expectedRevision: staleRevision, changes: { description: "changed" } });
  await expect(retry(staleHost, { projectId: stale.project.id, resourceId: stale.resource.id,
    expectedRevision: staleRevision })).rejects.toMatchObject({ code: "revision-conflict" });

  const release = Promise.withResolvers<void>();
  const replaced = await failedFixture(release.promise);
  const replacement = join(replaced.root, "replacement.md");
  await writeFile(replacement, "replacement");
  const current = await replaced.ctx.userResources.replace({ projectId: replaced.project.id,
    resourceId: replaced.resource.id, expectedRevision: replaced.resource.revision, operationId: "content-retry-replace" }, replacement);
  const replacedHost = resourceHost(replaced.ctx);
  try {
    await expect(retry(replacedHost, { projectId: replaced.project.id, resourceId: replaced.resource.id,
      expectedRevision: current.revision })).rejects.toMatchObject({
        code: "operation-conflict", message: expect.stringMatching(/pending|processing/),
      });
  } finally {
    release.resolve();
  }

  const deleted = await failedFixture();
  await deleted.ctx.userResources.delete({ projectId: deleted.project.id, resourceId: deleted.resource.id,
    expectedRevision: deleted.resource.revision, operationId: "content-retry-delete" });
  const deletedHost = resourceHost(deleted.ctx);
  await expect(retry(deletedHost, { projectId: deleted.project.id, resourceId: deleted.resource.id,
    expectedRevision: deleted.resource.revision })).rejects.toMatchObject({ code: "resource-unavailable" });
});

it("does not cancel an old-generation task after replacement, and rejects its late result", async () => {
  const entered = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let oldAborted = false;
  const extract = vi.fn(async (_path: string, signal: AbortSignal) => {
    if (extract.mock.calls.length === 1) {
      entered.resolve();
      const aborted = new Promise<void>(resolve => signal.addEventListener("abort", () => {
        oldAborted = true;
        resolve();
      }, { once: true }));
      await Promise.race([release.promise, aborted]);
      signal.throwIfAborted();
      return ready("old generation");
    }
    return ready("new generation");
  });
  const { ctx, project, resource, root } = await fixture({ extractor: extract });
  ctx.userResources = new UserResourceService(ctx);
  ctx.content.start();
  await entered.promise;

  const replacement = join(root, "replacement.md");
  await writeFile(replacement, "replacement");
  const replaced = await ctx.userResources.replace({ projectId: project.id, resourceId: resource.id,
    expectedRevision: resource.revision, operationId: "content-cancel-generation" }, replacement);
  expect(ctx.content.status(project.id, resource.id)).toMatchObject({
    status: "pending", source_asset_generation: replaced.assetGeneration,
  });

  const host = resourceHost(ctx);
  await expect(cancel(host, { projectId: project.id, resourceId: resource.id, expectedRevision: replaced.revision }))
    .resolves.toMatchObject({ status: "not-active", assetGeneration: replaced.assetGeneration });
  expect(oldAborted).toBe(false);

  release.resolve();
  await ctx.content.idle();
  expect(ctx.content.read(project.id, resource.id)).toMatchObject({
    body: "new generation", source_asset_generation: replaced.assetGeneration,
  });
  expect(extract).toHaveBeenCalledTimes(2);
});

async function failedFixture(waitAfterFailure?: Promise<void>) {
  let attempted = false;
  const extract = async () => {
    if (attempted) await waitAfterFailure;
    attempted = true;
    throw new ContentError("empty_content");
  };
  const state = await fixture({ extractor: extract });
  state.ctx.userResources = new UserResourceService(state.ctx);
  state.ctx.content.start();
  await state.ctx.content.idle();
  expect(state.ctx.content.status(state.project.id, state.resource.id)?.status).toBe("failed");
  return state;
}

type ResourceHost = ReturnType<typeof resourceHost>;
interface ContentAction {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
}

function retry(host: ResourceHost, { projectId, resourceId, expectedRevision }: ContentAction) {
  return host.json(projectId, "POST", `/${resourceId}/content/retry`, { expectedRevision });
}

function cancel(host: ResourceHost, { projectId, resourceId, expectedRevision }: ContentAction) {
  return host.json(projectId, "POST", `/${resourceId}/content/cancel`, { expectedRevision });
}
