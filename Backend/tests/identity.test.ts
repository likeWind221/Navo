import { expect, test, vi } from "vitest";
import { createHostIdentity } from "../mastra/identity.js";

const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";
type Host = ReturnType<typeof createHostIdentity>;
async function prepare(host: Host, replace = false) {
  const { challenge } = await host.sync({ action: "prepare" });
  return { action: "confirm" as const, challenge: challenge!, code: "c".repeat(64), replace };
}

test("verified session, stable renewal, conflict, explicit switch and logout", async () => {
  let userId = alice;
  const host = createHostIdentity(async () => ({ userId, seconds: 300 }));
  await host.sync({ action: "guest", owner: null });
  const changed = vi.fn();
  host.subscribe(changed);
  const first = await prepare(host);
  await host.sync(first);
  await expect(host.sync(first)).rejects.toThrow();
  const a = host.current();
  await host.sync(await prepare(host));
  expect(host.current().revision).toBe(a.revision);
  userId = bob;
  await host.sync(await prepare(host));
  expect(host.current().status).toBe("conflict");
  expect(a.signal.aborted).toBe(true);
  await host.sync(await prepare(host, true));
  await host.sync({ action: "logout", owner: alice });
  expect(host.current().userId).toBe(bob);
  await host.sync({ action: "logout", owner: bob });
  expect(host.current().userId).toBeNull();
  expect(changed).toHaveBeenCalledTimes(4);
});

test("offline preserves owner and lease expiry invalidates tasks", async () => {
  vi.useFakeTimers();
  try {
    const host = createHostIdentity(async () => ({ userId: alice, seconds: 5 }));
    await host.sync(await prepare(host));
    await host.sync({ action: "offline", owner: alice });
    expect(host.current()).toMatchObject({ status: "offline", userId: alice });
    vi.advanceTimersByTime(5100);
    expect(host.current().status).toBe("expired");
  } finally { vi.useRealTimers(); }
});

test("late renewal cannot undo logout", async () => {
  const host = createHostIdentity(async () => ({ userId: alice, seconds: 60 }));
  await host.sync(await prepare(host));
  const pending = host.sync(await prepare(host));
  await host.sync({ action: "logout", owner: alice });
  await expect(pending).rejects.toThrow("Stale");
  expect(host.current().status).toBe("guest");
});

test("logout during the first exchange cannot revive the account", async () => {
  const host = createHostIdentity(async () => ({ userId: alice, seconds: 60 }));
  const pending = host.sync(await prepare(host));
  await host.sync({ action: "logout", owner: alice });
  await expect(pending).rejects.toThrow("Stale");
  expect(host.current().userId).toBeNull();
});
