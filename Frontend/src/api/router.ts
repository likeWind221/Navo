import { identity, state, subscribe } from "./session";

type Operation<T> = (signal: AbortSignal) => Promise<T>;

export class SessionUnavailable extends Error {}

function restored() {
  return new Promise<void>(resolve => {
    const unsubscribe = subscribe(() => {
      if (!state.ready || state.busy) return;
      unsubscribe();
      resolve();
    });
  });
}

// Fixed Host operations use api directly, including during Cloud outages.
export async function byIdentity<T>(operations: {
  local: Operation<T>;
  cloud: (signal: AbortSignal, ownerId: string) => Promise<T>;
}) {
  const initial = state.ready ? identity() : undefined;
  while (!state.ready || state.busy) await restored();
  initial?.signal.throwIfAborted();
  const { ownerId, offline, user } = state;
  if (offline || (ownerId && !user)) throw new SessionUnavailable();
  const { signal } = identity();
  try {
    return await (ownerId ? operations.cloud(signal, ownerId) : operations.local(signal));
  } finally {
    signal.throwIfAborted();
  }
}

export function cloudOnly<T>(expected: string, execute: Operation<T>) {
  return byIdentity<T>({
    local: async () => { throw new SessionUnavailable(); },
    cloud: async (signal, ownerId) => {
      if (expected !== ownerId) throw new SessionUnavailable();
      return execute(signal);
    },
  });
}
