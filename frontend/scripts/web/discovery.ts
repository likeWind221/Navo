import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface WorkspaceRecord {
  readonly url: string;
  readonly instanceId: string;
}

export const workspaceIdentityPath = "/api/v1/local/identity";
export const workspaceIdentityHeader = "X-Navo-Workspace-Id";
export const workspaceShutdownHeader = "X-Navo-Workspace-Shutdown";

export function workspaceUrl(value: string): string | undefined {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/$/u.test(value)) return undefined;
  const port = Number(value.slice("http://127.0.0.1:".length, -1));
  return port <= 65535 ? value : undefined;
}

export async function findWorkspace(path: string, fetcher: typeof fetch = fetch): Promise<string | undefined> {
  const record = await readWorkspace(path);
  if (record === undefined) return undefined;
  try {
    const response = await fetcher(new URL(workspaceIdentityPath, record.url), {
      signal: AbortSignal.timeout(500),
      redirect: "error",
    });
    await response.body?.cancel();
    if (response.status === 204 && response.headers.get(workspaceIdentityHeader) === record.instanceId) return record.url;
  } catch {
    return undefined;
  }
  return undefined;
}

export async function publishWorkspace(path: string, record: WorkspaceRecord): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${record.instanceId}.tmp`;
  await writeFile(temporary, JSON.stringify(record), { mode: 0o600, flag: "wx" });
  try {
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function releaseWorkspace(path: string, instanceId: string): Promise<void> {
  const record = await readWorkspace(path);
  if (record?.instanceId === instanceId) await rm(path, { force: true });
}

async function readWorkspace(path: string): Promise<WorkspaceRecord | undefined> {
  try {
    const value: unknown = JSON.parse(await readFile(path, "utf8"));
    if (value === null || typeof value !== "object"
      || !("url" in value) || typeof value.url !== "string"
      || !("instanceId" in value) || typeof value.instanceId !== "string"
      || !/^[0-9a-f]{32}$/u.test(value.instanceId)) return undefined;
    const url = workspaceUrl(value.url);
    return url === undefined ? undefined : { url, instanceId: value.instanceId };
  } catch (error) {
    if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}
