import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { createCloud } from "../mastra/cloud.js";
import { createHostIdentity } from "../mastra/identity.js";

const owner = randomUUID();
const secret = () => randomBytes(32).toString("hex");
const paths: string[] = [];
function newFile() {
  const dir = mkdtempSync(join(tmpdir(), "navo-host-"));
  paths.push(dir);
  return join(dir, "credential.enc");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const dir of paths.splice(0)) rmSync(dir, { recursive: true, force: true });
});

test("encrypted round trip with platform protection", () => {
  if (process.platform === "win32") vi.stubEnv("NAVO_MODEL_MASTER_KEY", undefined);
  else vi.stubEnv("NAVO_MODEL_MASTER_KEY", secret());
  const file = newFile();
  const token = secret();
  createCloud(file).accept({ userId: owner, token, seconds: 300 });
  expect(readFileSync(file, "utf8")).not.toContain(token);
  const restored = createCloud(file);
  restored.load();
  expect(restored.owner()).toBe(owner);
}, 30000);

test("restore, rotate and reject old tasks without leaking the token", async () => {
  vi.stubEnv("NAVO_MODEL_MASTER_KEY", secret());
  const file = newFile();
  const token = secret();
  const next = secret();
  let release!: () => void;
  const calls: string[] = [];
  const transport: typeof fetch = async (url, options) => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    const auth = new Headers(options?.headers).get("authorization");
    if (path.endsWith("/rotate")) {
      expect(auth === "Bearer " + token).toBe(true);
      return Response.json({ userId: owner, seconds: 300, token: next });
    }
    if (path.endsWith("/revoke")) return Response.json({});
    expect(auth === "Bearer " + next).toBe(true);
    if (path.endsWith("/search")) await new Promise<void>(resolve => { release = resolve; });
    return Response.json({ userId: owner, seconds: 300 });
  };
  const first = createCloud(file, transport);
  const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() - 13 * 3600000);
  first.accept({ userId: owner, token, seconds: 300 });
  clock.mockRestore();
  const client = createCloud(file, transport);
  const host = createHostIdentity(client.exchange, client);
  const stop = host.start();
  try {
    await vi.waitFor(() => expect(host.current().status).toBe("authenticated"));
    expect(calls).toContain("/navo/v1/host/rotate");
    expect(JSON.stringify(host.current())).not.toContain(next);
    await expect(host.post("https://example.test/steal", {})).rejects.toMatchObject({ status: 403 });
    await expect(host.post("/navo/v1/account/password", {})).rejects.toMatchObject({ status: 403 });
    const stale = host.post("/navo/v1/demo/search", {});
    await host.sync({ action: "logout", owner });
    release();
    await expect(stale).rejects.toMatchObject({ name: "AbortError" });
    await expect(host.post("/navo/v1/demo/search", {})).rejects.toMatchObject({ status: 401 });
    await vi.waitFor(() => expect(calls.filter(p => p.endsWith("/revoke")).length).toBe(2));
    const again = createCloud(file, transport);
    again.load();
    expect(again.owner()).toBeUndefined();
  } finally { stop?.(); }
});

test("offline revoke survives restart and is retried without restoring the account", async () => {
  vi.stubEnv("NAVO_MODEL_MASTER_KEY", secret());
  const file = newFile();
  const offline = createCloud(file, async () => { throw new Error("offline"); });
  offline.accept({ userId: owner, seconds: 300, token: secret() });
  offline.clear();
  const online = vi.fn(async () => Response.json({}));
  const restarted = createCloud(file, online);
  restarted.load();
  expect(restarted.owner()).toBeUndefined();
  await restarted.flush();
  expect(online).toHaveBeenCalledTimes(1);
  await restarted.flush();
  expect(online).toHaveBeenCalledTimes(1);
});

test("invalid storage key never writes plaintext", () => {
  vi.stubEnv("NAVO_MODEL_MASTER_KEY", "invalid");
  const file = newFile();
  const client = createCloud(file, async () => Response.json({}));
  expect(() => client.accept({ userId: owner, token: secret(), seconds: 300 })).toThrow();
  expect(client.owner()).toBeUndefined();
  expect(() => readFileSync(file)).toThrow();
});

test("a delayed renewal failure cannot expire a newly linked identity", async () => {
  vi.stubEnv("NAVO_MODEL_MASTER_KEY", secret());
  let release!: () => void;
  const client = createCloud(newFile(), async url => {
    const path = new URL(String(url)).pathname;
    if (path.endsWith("/session")) {
      await new Promise<void>(resolve => { release = resolve; });
      return new Response(null, { status: 401 });
    }
    return Response.json({ userId: owner, token: secret(), seconds: 300 });
  });
  client.accept({ userId: owner, token: secret(), seconds: 300 });
  const host = createHostIdentity(client.exchange, client);
  const renewal = host.restore();
  const { challenge } = await host.sync({ action: "prepare" });
  await host.sync({ action: "confirm", challenge: challenge!, code: secret(), replace: false });
  release();
  await renewal;
  expect(host.current()).toMatchObject({ status: "authenticated", userId: owner });
  expect(client.owner()).toBe(owner);
});

test("timeout stops Cloud operations while keeping the account", async () => {
  vi.stubEnv("NAVO_MODEL_MASTER_KEY", secret());
  const client = createCloud(newFile(), async url => {
    if (String(url).endsWith("/search")) throw new DOMException("timeout", "TimeoutError");
    return Response.json({ userId: owner, seconds: 300 });
  });
  client.accept({ userId: owner, token: secret(), seconds: 300 });
  const host = createHostIdentity(client.exchange, client);
  await host.restore();
  await expect(host.post("/navo/v1/demo/search", {})).rejects.toMatchObject({ name: "TimeoutError" });
  expect(host.current()).toMatchObject({ status: "offline", userId: owner });
  await host.restore();
  expect(host.current().status).toBe("authenticated");
});
