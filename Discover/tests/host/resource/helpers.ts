import type { Context } from "../../../src/lifecycle.js";
import { afterEach, expect } from "vitest";

import { parseLibrarySnapshot } from "../../../shared/http/resource/validation.js";
import { createHttpHost } from "../../../src/server.js";

const authorization = "Bearer resource-owner";
const servers: ReturnType<typeof createHttpHost>[] = [];

afterEach(async () => {
  for (const server of servers.splice(0).reverse()) await server.close();
});

export function resourceHost(ctx: Context, mayAccessProject = (_projectId: string) => true) {
  const server = createHttpHost(ctx, {
    authenticate: token => token === "resource-owner" ? "owner" : undefined,
    mayAccessProject: (_principal, projectId) => mayAccessProject(projectId),
    localWorkspace: true,
  });
  servers.push(server);
  let origin: Promise<string> | undefined;

  async function request(projectId: string, method: "GET" | "POST" | "PATCH", path: string,
    payload?: Record<string, unknown>) {
    return server.inject({
      method, url: resourcePath(projectId, path), headers: { authorization },
      ...(payload === undefined ? {} : { payload }),
    });
  }

  return {
    request,
    async json(projectId: string, method: "GET" | "POST" | "PATCH", path: string, payload?: Record<string, unknown>): Promise<unknown> {
      const result = await request(projectId, method, path, payload);
      const body = result.json();
      if (result.statusCode >= 400) throw new ResourceApiError(result.statusCode, body);
      return body;
    },
    async events(projectId: string, path: string, payload: Record<string, unknown>): Promise<unknown[]> {
      const result = await request(projectId, "POST", path, payload);
      if (result.statusCode >= 400) throw new ResourceApiError(result.statusCode, result.json());
      expect(result.headers["content-type"]).toContain("text/event-stream");
      return result.body.split("\n\n").flatMap(frame => {
        const value = eventValue(frame);
        return value === undefined ? [] : [value];
      });
    },
    async *follow(projectId: string, path: string | null, signal: AbortSignal) {
      origin ??= server.listen({ host: "127.0.0.1", port: 0 });
      const result = await fetch(`${await origin}${resourcePath(projectId, "/events")}`, {
        method: "POST", headers: { authorization, "content-type": "application/json", connection: "close" },
        body: JSON.stringify({ path }), signal,
      });
      if (!result.ok) throw new ResourceApiError(result.status, await result.json());
      expect(result.headers.get("content-type")).toContain("text/event-stream");
      const reader = result.body!.getReader();
      const decoder = new TextDecoder();
      let pending = "";
      try {
        for (;;) {
          const next = await reader.read();
          if (next.done) return;
          pending += decoder.decode(next.value, { stream: true });
          const frames = pending.split("\n\n");
          pending = frames.pop()!;
          for (const frame of frames) {
            const value = eventValue(frame);
            if (value !== undefined) yield parseLibrarySnapshot(value);
          }
        }
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    },
  };
}

class ResourceApiError extends Error {
  readonly code: string;

  constructor(readonly status: number, body: unknown) {
    expect(body).toMatchObject({ code: expect.any(String), message: expect.any(String) });
    const failure = body as { readonly code: string; readonly message: string };
    super(failure.message);
    this.code = failure.code;
  }
}

function resourcePath(projectId: string, tail: string): string {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/resources${tail}`;
}

function eventValue(frame: string): unknown {
  const data = frame.split("\n").find(line => line.startsWith("data: "));
  if (data === undefined) return undefined;
  const body = JSON.parse(data.slice(6)) as unknown;
  if (frame.startsWith("event: error\n")) throw new ResourceApiError(200, body);
  return body;
}
