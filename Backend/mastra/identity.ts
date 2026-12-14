import { createHash, randomBytes } from "node:crypto";
import { CloudError, createCloud, linked } from "./cloud.js";
import { z } from "zod";

type Status = "initializing" | "guest" | "authenticated" | "offline" | "expired" | "conflict";
const lease = z.object({ scopes: z.array(z.string()).default([]), userId: z.uuid(), seconds: z.number().int().min(1).max(300) });
const hex = z.string().regex(/^[a-f0-9]{64}$/);
export const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("prepare") }).strict(),
  z.object({ action: z.literal("confirm"), challenge: hex, code: hex, replace: z.boolean() }).strict(),
  z.object({ action: z.enum(["guest", "offline", "expired", "logout"]), owner: z.string().nullable() }).strict(),
]);

type Exchange = (code: string, verifier: string) => Promise<unknown>;

export function createHostIdentity(exchange: Exchange, cloud?: ReturnType<typeof createCloud>) {
  let lifetime = new AbortController();
  let chatKey = "";
  let scopes: readonly string[] = [];
  let revision = 0;
  let barrier = 0;
  let status: Status = "initializing";
  let userId: string | null = null;
  let timer: NodeJS.Timeout | undefined;
  const pending = new Map<string, { verifier: string; until: number }>();
  const current = () => Object.freeze({ status, userId, revision, scopes, signal: lifetime.signal });
  const listeners = new Set<() => void>();

  function change(next: Status, owner: string | null, seconds = 0, permissions: readonly string[] = []) {
    if (seconds) {
      clearTimeout(timer);
      timer = setTimeout(() => change("expired", owner), seconds * 1000);
      timer.unref();
    }
    const sorted = [...new Set(permissions)].sort();
    if (next === status && owner === userId && JSON.stringify(scopes) === JSON.stringify(sorted)) return;
    scopes = Object.freeze(sorted);
    if (next === "guest" || next === "expired") clearTimeout(timer);
    const previous = lifetime;
    lifetime = new AbortController();
    pending.clear();
    if (next === "authenticated" && (owner !== userId || !chatKey)) chatKey = randomBytes(32).toString("hex");
    if (next !== "authenticated" && next !== "offline") chatKey = "";
    status = next;
    userId = owner;
    revision++;
    barrier++;
    previous.abort();
    listeners.forEach(listener => listener());
  }

  let refreshing = false;
  let linking = false;
  async function restore() {
    if (!cloud || refreshing || linking || !cloud.owner() || status === "conflict") return;
    refreshing = true;
    const before = barrier;
    try {
      const result = await cloud.resume(lifetime.signal);
      if (before === barrier) change("authenticated", result.userId, result.seconds, result.scopes);
    } catch (error) {
      if (linking || before !== barrier || (error instanceof CloudError && error.status === 409)) return;
      if (error instanceof CloudError && [401, 403].includes(error.status)) {
        change("expired", userId);
        cloud.clear();
      } else change("offline", userId);
    } finally { refreshing = false; }
  }

  function start() {
    if (!cloud) return;
    try { cloud.load(); } catch { change("offline", null); }
    if (cloud.owner()) change("offline", cloud.owner()!);
    const tick = () => {
      void cloud.flush();
      void restore().catch(() => change("offline", userId));
    };
    tick();
    const interval = setInterval(tick, 120000);
    interval.unref();
    return () => clearInterval(interval);
  }

  async function post(path: string, body: unknown, cancel?: AbortSignal) {
    const snap = current();
    if (!cloud || snap.status !== "authenticated" || !snap.userId) throw new CloudError(401);
    const signal = cancel ? AbortSignal.any([snap.signal, cancel]) : snap.signal;
    try {
      const value = await cloud.post(path, body, snap.userId, signal);
      signal.throwIfAborted();
      return value;
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof CloudError && error.status === 401) {
        change("expired", snap.userId);
        cloud.clear();
      } else if (!(error instanceof CloudError)) change("offline", snap.userId);
      throw error;
    }
  }

  async function sync(input: z.infer<typeof command>) {
    if (input.action === "prepare") {
      for (const [key, value] of pending) if (value.until <= Date.now()) pending.delete(key);
      if (pending.size >= 64) throw new Error("Busy");
      const verifier = randomBytes(32).toString("hex");
      const challenge = createHash("sha256").update(verifier).digest("hex");
      pending.set(challenge, { verifier, until: Date.now() + 30000 });
      return { challenge };
    }
    if (input.action === "confirm") {
      const entry = pending.get(input.challenge);
      pending.delete(input.challenge);
      if (!entry || entry.until <= Date.now()) throw new Error("Expired");
      if (linking) throw new Error("Identity change in progress");
      if (input.replace && userId) change("conflict", userId);
      const before = barrier;
      linking = true;
      let grant: unknown;
      try { grant = await exchange(input.code, entry.verifier); }
      finally { linking = false; }
      const result = lease.parse(grant);
      if (barrier !== before || entry.until <= Date.now()) {
        cloud?.discard(linked.parse(grant).token);
        throw new Error("Stale");
      }
      if (!input.replace && (status === "conflict" || (userId && userId !== result.userId))) {
        change("conflict", userId);
        cloud?.clear();
        cloud?.discard(linked.parse(grant).token);
        return { status: "conflict" };
      }
      try { cloud?.accept(linked.parse(grant)); }
      catch { change("offline", userId); throw new Error("Host storage unavailable"); }
      change("authenticated", result.userId, result.seconds, result.scopes);
    } else if (input.action === "guest") {
      if (!userId) {
        change("guest", null);
      } else {
        change("conflict", userId);
        cloud?.clear();
        return { status: "conflict" };
      }
    } else if (input.owner && input.owner === userId) {
      if (input.action === "logout") change("guest", null);
      else change(input.action, userId);
      if (input.action !== "offline") cloud?.clear();
    } else if (!userId) {
      pending.clear();
      barrier++;
      change("initializing", null);
    } else return { status: "conflict" };
    return { status, revision, ...(input.action === "confirm" && { chatKey }) };
  }

  function resource(key?: string) {
    if (!userId && (status === "guest" || status === "initializing") && !key) return "navo-local";
    if (userId && chatKey && key === chatKey && (status === "authenticated" || status === "offline")) {
      return "account:" + userId;
    }
    return null;
  }

  return { current, sync, start, restore, post, resource, subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  } };
}

const cloud = createCloud();
export const hostIdentity = createHostIdentity(cloud.exchange, cloud);
export const cloudClient = { post: hostIdentity.post };
