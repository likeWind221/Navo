import type { Profile } from "./cloud";

let lifetime = new AbortController();
let revision = 0;
export const identity = () => ({ revision, signal: lifetime.signal });

export function expire(message = "登录已过期，请重新登录。") {
  update({ ...state, ready: true, user: null, busy: false, offline: false, message });
}

interface State {
  user: Profile | null;
  ownerId: string | null;
  ready: boolean;
  busy: boolean;
  message: string;
  offline: boolean;
}

export let state: Readonly<State> = { ownerId: null, ready: false, user: null, busy: false, message: "", offline: false };
const listeners = new Set<() => void>();
export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function update(next: State, invalidate = false) {
  const previous = lifetime;
  if (invalidate || state.ownerId !== next.ownerId || state.offline !== next.offline || !!state.user !== !!next.user) {
    lifetime = new AbortController();
    revision++;
  }
  state = Object.freeze(next);
  if (previous !== lifetime) previous.abort();
  listeners.forEach(listener => listener());
}
