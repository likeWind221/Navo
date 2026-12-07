import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { agentTurnMethod, RpcError } from "../../../../rpc/index.js";
import { resolveHostLaunchConfig } from "../launch.js";
import { KernelHostProcess } from "../process.js";

const repoRoot = resolve(fileURLToPath(new URL("../../../../", import.meta.url)));

describe("KernelHostProcess", () => {
  it("returns the authenticated loopback address only after the desktop Host is ready", async () => {
    const token = "local-desktop-test-token-0123456789";
    const host = createMockHost({ NAVO_HTTP_PORT: "0", NAVO_HTTP_TOKEN: token, NAVO_HTTP_ORIGIN: "null" });
    try {
      const connection = await host.httpConnection();
      expect(connection).toEqual({ origin: expect.stringMatching(/^http:\/\/127\.0\.0\.1:\d+$/), token });
      const endpoint = `${connection.origin}/api/v1/projects`;
      expect((await fetch(endpoint)).status).toBe(401);
      const preflight = await fetch(endpoint, { method: "OPTIONS", headers: { origin: "null" } });
      expect(preflight.status).toBe(204);
      expect(preflight.headers.get("access-control-allow-origin")).toBe("null");
      const response = await fetch(endpoint, { headers: { authorization: `Bearer ${token}`, origin: "null" } });
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ projects: expect.any(Array) });
      await host.close();
      await expect(fetch(endpoint)).rejects.toThrow();
    } finally {
      await host.close();
    }
  });

  it("does not spawn a Host when closed during the queued start", async () => {
    const host = createMockHost({});
    const rejected = expect(host.start()).rejects.toMatchObject({ code: "connection-closed" });
    await host.close();
    await rejected;
  });

  it("starts one Mock Host and routes a complete stream", async () => {
    const host = createMockHost({ NAVO_MOCK_TEXT: "测试回复", NAVO_MOCK_CHUNK_CHARS: "2" });
    const first = host.start();
    const second = host.start();
    expect(first).toBe(second);

    const events = [];
    for await (const event of host.stream(agentTurnMethod, {
      sessionId: "session-1",
      requestId: "request-1",
      text: "你好",
    })) events.push(event);

    expect(events[0]?.type).toBe("started");
    expect(events.filter((event) => event.type === "text-delta").map((event) => event.text).join(""))
      .toBe("测试回复");
    expect(events.at(-1)).toEqual({ type: "completed" });
    await host.close();
  });

  it("propagates cancellation and closes a hanging Host", async () => {
    const host = createMockHost({ NAVO_MOCK_MODE: "hang" });
    const controller = new AbortController();
    const consume = (async () => {
      for await (const event of host.stream(agentTurnMethod, {
        sessionId: "session-2",
        requestId: "request-2",
        text: "等待",
      }, { signal: controller.signal })) {
        if (event.type === "started") controller.abort();
      }
    })();

    await expect(consume).rejects.toMatchObject({ code: "cancelled" } satisfies Partial<RpcError>);
    await host.close();
  });

  it("turns a Host crash into a closed RPC stream", async () => {
    const host = createMockHost({ NAVO_MOCK_MODE: "crash" });
    const consume = (async () => {
      for await (const _event of host.stream(agentTurnMethod, {
        sessionId: "session-3",
        requestId: "request-3",
        text: "崩溃",
      })) { /* consume until failure */ }
    })();

    await expect(consume).rejects.toMatchObject({ code: "connection-closed" } satisfies Partial<RpcError>);
    await host.close();
  });

  it("rejects when the child cannot start", async () => {
    const host = new KernelHostProcess({
      command: resolve(repoRoot, "missing-kernel-host-command"),
      args: [],
      cwd: repoRoot,
      env: process.env,
      readyMarker: "ready",
      startTimeoutMs: 500,
      stopTimeoutMs: 500,
    }, () => undefined);

    await expect(host.start()).rejects.toBeInstanceOf(Error);
    await host.close();
  });
});

function createMockHost(overrides: NodeJS.ProcessEnv): KernelHostProcess {
  const config = resolveHostLaunchConfig({
    appPath: resolve(repoRoot, "frontend"),
    runtime: "node",
    env: { ...process.env, ...overrides, NAVO_REPO_ROOT: repoRoot, NAVO_HOST_MODE: "mock" },
  });
  return new KernelHostProcess({
    ...config,
    startTimeoutMs: 5_000,
    stopTimeoutMs: 2_000,
  }, () => undefined);
}
