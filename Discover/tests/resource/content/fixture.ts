import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Context } from "../../../src/lifecycle.js";
import { afterEach } from "vitest";
import { StorageService } from "../../../src/storage/index.js";
import { ProjectStore } from "../../../src/project/store.js";
import { NodeStore } from "../../../src/node/index.js";
import { ProjectWorkspaceStore } from "../../../src/workspace/index.js";
import { ResourceRecovery, ResourceService } from "../../../src/resource/index.js";
import { ContentProcessor, type ContentProcessorConfig } from "../../../src/resource/content.js";

const contexts: Context[] = [];
const roots: string[] = [];
afterEach(async () => {
  for (const ctx of contexts.splice(0)) await ctx.close();
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

export async function openContent(path: string, config: ContentProcessorConfig = {}) {
  const ctx = new Context();
  contexts.push(ctx);
  ctx.storage = new StorageService(ctx, { path });
  ctx.projects = new ProjectStore(ctx);
  ctx.nodes = new NodeStore(ctx);
  ctx.projectWorkspaces = new ProjectWorkspaceStore(ctx);
  ctx.resources = new ResourceService(ctx);
  await ResourceRecovery(ctx);
  ctx.content = new ContentProcessor(ctx, config);
  return ctx;
}

export async function fixture(config: ContentProcessorConfig = {}) {
  const base = await mkdtemp(join(tmpdir(), "navo-content-"));
  roots.push(base);
  const path = join(base, "navo.db");
  const root = join(base, "workspace");
  await mkdir(root);
  const ctx = await openContent(path, config);
  const project = ctx.projects.create({ name: "Content", goal: null });
  const workspace = await ctx.projectWorkspaces.create(project.id, root);
  const input = { projectId: project.id, owner: { kind: "main" as const }, sourceRef: "source.md",
    name: "Report", description: "Report", type: "text/markdown" };
  await writeFile(join(root, "source.md"), "# Original\n");
  const resource = await ctx.resources.publish(input);
  return { ctx, project, root, path, workspace, resource, input };
}

export const ready = (body = "body") => ({ status: "ready" as const, body, pageMap: [], extractorVersion: "test-v1" });
