import { api, paths } from "./api";
import { request } from "./cloud";
import { identity, state, subscribe } from "./session";

interface Reply { chatKey?: string; challenge?: string; status?: string }
declare global {
  interface Window { navoIdentity?: (command: object) => Promise<Reply> }
}

async function send(body: object): Promise<Reply> {
  if (window.navoIdentity) return window.navoIdentity(body);
  return (await api.post<Reply>(paths.identity, body, {
    timeout: 7000, headers: { "X-Navo-Identity": "1" },
  })).data;
}

type LinkState = "idle" | "linked" | "conflict" | "unavailable";
let key = "";
export const chatAccess = () => key;
export function chatHeaders() {
  return key ? { "X-Navo-Chat": key } : {};
}
let message: LinkState = "idle";
const listeners = new Set<() => void>();
export const hostMessage = () => message;
export function listenHost(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function report(value: LinkState) {
  message = value;
  listeners.forEach(listener => listener());
}

let queue = Promise.resolve();
let generation = 0;
export function syncHost(replace = false, previous: string | null = null) {
  const snapshot = state;
  const current = ++generation;
  const { signal } = identity();
  const owner = snapshot.ownerId;
  const active = () => !signal.aborted && current === generation;
  if ((previous !== null && previous !== owner) || !snapshot.user) {
    key = "";
    report("idle");
  }
  queue = queue.then(async () => {
    if (!owner || snapshot.offline || !snapshot.user) {
      const action = !owner && previous ? "logout" : snapshot.offline ? "offline" : owner ? "expired" : "guest";
      await send({ action, owner: owner ?? previous });
      if (active()) report("idle");
      return;
    }
    if (!active()) return;
    if (previous && previous !== owner) await send({ action: "expired", owner: previous });
    if (!active()) return;
    const { challenge } = await send({ action: "prepare" });
    if (!active()) return;
    if (!challenge || !/^[a-f0-9]{64}$/.test(challenge)) throw new Error();
    const { status, data } = await request("link", { userId: owner, challenge }, signal);
    if (!active()) return;
    if (status !== 200 || !data.code || !/^[a-f0-9]{64}$/.test(data.code)) throw new Error();
    const reply = await send({ action: "confirm", challenge, code: data.code, replace });
    if (!active()) return;
    key = reply.status === "authenticated" && reply.chatKey && /^[a-f0-9]{64}$/.test(reply.chatKey)
      ? reply.chatKey : "";
    if (reply.status === "conflict") report("conflict");
    else if (reply.status === "authenticated") report("linked");
    else throw new Error();
  }).catch(async () => {
    if (active() && owner && snapshot.user && !snapshot.offline) {
      await send({ action: "offline", owner }).catch(() => undefined);
    }
    if (active()) report(owner ? "unavailable" : "idle");
  });
  return queue;
}

export function watchHost(restore: () => void) {
  let previous = state;
  const stop = subscribe(() => {
    const before = previous;
    previous = state;
    if (state.ready && !state.busy && (before.busy || !before.ready || before.ownerId !== state.ownerId
      || !!before.user !== !!state.user || before.offline !== state.offline)) {
      void syncHost(false, before.ownerId);
    }
  });
  const timer = window.setInterval(() => {
    if (!state.busy && state.ownerId && navigator.onLine) restore();
  }, 120000);
  return () => {
    stop();
    window.clearInterval(timer);
  };
}
