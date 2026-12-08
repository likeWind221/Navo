import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Context } from "../../../src/lifecycle.js";
import { afterEach, expect, vi } from "vitest";

import { createApp } from "../../../src/app.js";
import { MockLLMAdapter } from "../../../src/Agent/adapters/mock.js";
import { temporaryDatabase } from "../../helpers/storage.js";
import type { MockLLMEntry } from "../../../src/Agent/adapters/mock.js";

const apps = new Set<Context>();
const roots: string[] = [];

afterEach(async () => {
  await Promise.all([...apps].map(app => app.close()));
  apps.clear();
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

export async function createWorld(entries: readonly MockLLMEntry[]) {
  const path = await temporaryDatabase(roots, "navo-f114-storage-");
  const workspaceRoot = await mkdtemp(join(tmpdir(), "navo-f114-workspace-"));
  roots.push(workspaceRoot);

  let consumed = 0;
  let adapter: MockLLMAdapter;

  const open = async () => {
    const app = await createApp({
      storage: { path },
      node: { session: { model: { provider: "mock", model: "autorun" } } },
    });
    adapter = new MockLLMAdapter(entries.slice(consumed));
    app.llm.registerAdapter("mock", adapter);
    apps.add(app);
    return app;
  };

  const restart = async (app: Context) => {
    consumed += adapter.requests.length;
    apps.delete(app);
    await app.close();
    return open();
  };

  return {
    path,
    workspaceRoot,
    open,
    restart,
    requests: () => consumed + adapter.requests.length,
  };
}

export async function flushUntil(condition: () => boolean): Promise<void> {
  await vi.waitFor(() => expect(condition()).toBe(true));
}
