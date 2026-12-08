import { once } from "node:events";
import { mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { findWorkspace, publishWorkspace, releaseWorkspace } from "../../scripts/web/discovery.js";
import { workspaceShutdownHeader } from "../../shared/workspace.js";
import { localWebRequest } from "../../scripts/web/request.js";

const instanceId = "a".repeat(32);
const secondId = "b".repeat(32);

it.each([
  "https://127.0.0.1:5173/", "http://localhost:5173/", "http://127.0.0.1:65536/",
  "http://127.0.0.1:5173/?next=invalid", "http://127.0.0.1:5173@outside.invalid/",
])("does not probe noncanonical local URLs in the discovery file %#", async url => {
  await withRecord(async path => {
    await writeFile(path, JSON.stringify({ url, instanceId }));
    const fetcher = vi.fn<typeof fetch>();
    await expect(findWorkspace(path, fetcher)).resolves.toBeUndefined();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

it("rejects stale instance records, attaches to the published owner and preserves a newer record on cleanup", async () => {
  await withRecord(async path => {
    const server = createServer((request, response) => localWebRequest(request, response, {
      port: Number(new URL(url).port),
      token: "server-only", page: undefined, instanceId, shutdownKey: undefined,
      api: () => { throw new Error("The discovery route must not reach the business API."); },
      shutdown: () => { throw new Error("Discovery must not shut down the Host."); },
    }));
    const url = await listen(server);
    try {
      await writeFile(path, "{");
      await expect(findWorkspace(path)).resolves.toBeUndefined();
      await publishWorkspace(path, { url, instanceId: secondId });
      await expect(findWorkspace(path)).resolves.toBeUndefined();
      await publishWorkspace(path, { url, instanceId });
      await expect(findWorkspace(path)).resolves.toBe(url);
      await releaseWorkspace(path, secondId);
      await expect(findWorkspace(path)).resolves.toBe(url);
      await releaseWorkspace(path, instanceId);
      await expect(findWorkspace(path)).resolves.toBeUndefined();
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });
});

it("permits shutdown only from the launcher holding the owner key", async () => {
  const shutdown = vi.fn();
  const server = createServer((request, response) => localWebRequest(request, response, {
    port: Number(new URL(url).port), token: "server-only", page: undefined, instanceId,
    shutdownKey: "launcher-only", api: () => { throw new Error("Expected local control route."); }, shutdown,
  }));
  const url = await listen(server);
  try {
    const endpoint = new URL("/api/v1/local/shutdown", url);
    const headers = { Origin: endpoint.origin };
    expect((await fetch(endpoint, { method: "POST", headers })).status).toBe(403);
    expect(shutdown).not.toHaveBeenCalled();
    expect((await fetch(endpoint, { method: "POST", headers: { ...headers, [workspaceShutdownHeader]: "launcher-only" } })).status).toBe(204);
    expect(shutdown).toHaveBeenCalledOnce();
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});

async function withRecord(work: (path: string) => Promise<void>): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "navo-discovery-"));
  const path = join(directory, "workspace.json");
  try {
    await work(path);
  } finally {
    await unlink(path).catch(error => { if (error.code !== "ENOENT") throw error; });
    await rmdir(directory);
  }
}

async function listen(server: ReturnType<typeof createServer>): Promise<string> {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("Expected a loopback address.");
  return `http://127.0.0.1:${address.port}/`;
}
