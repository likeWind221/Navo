import type { RequestListener, Server } from "node:http";

export type LocalPageFactory = (root: string, server: Server) => Promise<LocalPageServer>;

export interface LocalPageServer {
  readonly handle: RequestListener;
  close(): Promise<void>;
}

export const workspaceIdentityPath = "/api/v1/local/identity";
export const workspaceIdentityHeader = "X-Navo-Workspace-Id";
export const workspaceShutdownPath = "/api/v1/local/shutdown";
export const workspaceShutdownHeader = "X-Navo-Workspace-Shutdown";

export function workspaceUrl(value: string): string | undefined {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/$/u.test(value)) return undefined;
  const port = Number(value.slice("http://127.0.0.1:".length, -1));
  return port <= 65535 ? value : undefined;
}
