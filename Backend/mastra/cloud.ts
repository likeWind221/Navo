import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { z } from "zod";
import { decryptKey, encryptKey, protectedKey } from "../models/secrets.js";

const token = z.string().regex(/^[a-f0-9]{64}$/);
const account = z.object({ userId: z.uuid(), token, rotated: z.number() });
const saved = z.object({
  origin: z.string(), hostId: z.uuid(), active: account.nullable(), pending: z.array(token),
});
type Saved = z.infer<typeof saved>;
export const linked = z.object({
  scopes: z.array(z.string()).default([]), userId: z.uuid(), seconds: z.number().int().min(1).max(300), token,
});

export class CloudError extends Error {
  constructor(readonly status: number) { super("Cloud request failed"); }
}

export function createCloud(file = process.env.NAVO_HOST_CREDENTIALS ||
  join(homedir(), ".navo", "mastra", "host.enc"), transport = fetch) {
  const base = new URL(process.env.NAVO_CLOUD_URL || "http://127.0.0.1:8128");
  if (base.protocol !== "https:" && !(base.protocol === "http:" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname))) throw new Error("Cloud requires HTTPS");

  let data: Saved = { origin: base.origin, hostId: randomUUID(), active: null, pending: [] };
  function load() {
    if (!existsSync(file)) return;
    const key = protectedKey.parse(JSON.parse(readFileSync(file, "utf8")));
    const value = saved.parse(JSON.parse(decryptKey(key)));
    if (value.origin !== base.origin) throw new Error("Unexpected Cloud origin");
    data = value;
  }

  function save() {
    const temp = file + "." + randomUUID();
    try {
      const sealed = encryptKey(JSON.stringify(data));
      mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
      writeFileSync(temp, JSON.stringify(sealed), { flag: "wx", mode: 0o600 });
      renameSync(temp, file);
    } catch {
      // Never restore a stale account after an unsuccessful replacement.
      rmSync(file, { force: true });
      throw new Error("Host credential storage unavailable");
    } finally {
      rmSync(temp, { force: true });
    }
  }

  async function request(path: string, body: unknown, secret?: string, cancel?: AbortSignal) {
    const url = new URL(path, base);
    if (url.origin !== base.origin || !url.pathname.startsWith("/navo/v1/") ||
      url.username || url.password) throw new CloudError(403);
    const timeout = AbortSignal.timeout(6500);
    const signal = cancel ? AbortSignal.any([timeout, cancel]) : timeout;
    signal.throwIfAborted();
    const result = await transport(url, {
      method: "POST", redirect: "error", credentials: "omit", signal,
      headers: { "Content-Type": "application/json", ...(secret && { Authorization: "Bearer " + secret }) },
      body: JSON.stringify(body),
    });
    if (!result.ok) throw new CloudError(result.status);
    const value: unknown = await result.json();
    signal.throwIfAborted();
    return value;
  }

  let flushing = false;
  async function flush() {
    if (flushing) return;
    flushing = true;
    try {
      for (const old of [...data.pending]) {
        try { await request("/navo/v1/host/revoke", {}, old); }
        catch (error) {
          if (error instanceof CloudError && error.status === 403) continue;
          if (!(error instanceof CloudError && error.status === 401)) break;
        }
        data.pending = data.pending.filter(item => item !== old);
        save();
      }
    } catch { /* retry on the next reconnect */ }
    finally { flushing = false; }
  }

  function replace(next: Saved["active"]) {
    const old = data.active;
    if (old && old.token !== next?.token) data.pending.push(old.token);
    data.active = next;
    try { save(); }
    catch (error) {
      data.active = null;
      if (next) data.pending.push(next.token);
      throw error;
    } finally { void flush(); }
  }

  return {
    load, flush,
    owner: () => data.active?.userId,
    async exchange(code: string, verifier: string) {
      const reply = await request("/navo/v1/host/exchange", { code, verifier, hostId: data.hostId });
      return linked.parse(reply);
    },
    accept(value: z.input<typeof linked>) {
      replace({ token: value.token, userId: value.userId, rotated: Date.now() });
    },
    discard(secret: string) {
      data.pending.push(secret);
      save();
      void flush();
    },
    clear() { if (data.active) replace(null); },
    async resume(signal: AbortSignal) {
      const old = data.active;
      if (!old) throw new CloudError(401);
      const rotate = Date.now() - old.rotated >= 12 * 3600000;
      let result: unknown;
      try {
        result = await request(rotate ? "/navo/v1/host/rotate" : "/navo/v1/host/session", {}, old.token, signal);
      } finally {
        if (old !== data.active) throw new CloudError(409);
      }
      signal.throwIfAborted();
      const lease = linked.omit({ token: true }).parse(result);
      if (lease.userId !== old.userId) throw new CloudError(401);
      if (rotate) replace({ ...old, token: linked.parse(result).token, rotated: Date.now() });
      return lease;
    },
    async post(path: string, body: unknown, owner: string, signal: AbortSignal) {
      const active = data.active;
      if (!active || owner !== active.userId) throw new CloudError(401);
      if (!/^\/navo\/v1\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(path) ||
        /^\/navo\/v1\/(host|account)(\/|$)/i.test(path)) throw new CloudError(403);
      try {
        return await request(path, body, active.token, signal);
      } catch (error) {
        if (active !== data.active) throw new CloudError(409);
        throw error;
      }
    },
  };
}
