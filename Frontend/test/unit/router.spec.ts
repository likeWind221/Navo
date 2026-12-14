import { expect, test, vi } from "vitest";
import { byIdentity, cloudOnly, SessionUnavailable } from "../../src/api/router";
import { expire, state, update } from "../../src/api/session";

function restore(ownerId: string | null) {
  const user = ownerId ? { userId: ownerId, nickname: ownerId, email: "", emailVerified: true, avatar: null } : null;
  update({ user, ownerId, ready: true, busy: false, offline: false, message: "" });
}

test("等待恢复，访客只走本地，账号只走云端", async () => {
  update({ ...state, ready: false });
  const local = vi.fn(async () => "local");
  const cloud = vi.fn(async (_signal: AbortSignal, id: string) => id);
  const pending = byIdentity({ local, cloud });
  expect(local).not.toHaveBeenCalled();
  restore(null);
  expect(await pending).toBe("local");
  await expect(cloudOnly("a", local)).rejects.toThrow(SessionUnavailable);
  restore("a");
  expect(await byIdentity({ local, cloud })).toBe("a");
  await expect(cloudOnly("b", local)).rejects.toThrow(SessionUnavailable);
  expect(local).toHaveBeenCalledTimes(1);
  expect(cloud).toHaveBeenCalledTimes(1);
});

test("云端失败、断网和过期均不改投访客", async () => {
  restore("a");
  const local = vi.fn(async () => "local");
  const cloud = vi.fn(async () => { throw new Error("network"); });
  await expect(byIdentity({ local, cloud })).rejects.toThrow("network");
  update({ ...state, offline: true });
  await expect(byIdentity({ local, cloud })).rejects.toThrow(SessionUnavailable);
  expire();
  expect(state.ownerId).toBe("a");
  await expect(byIdentity({ local, cloud })).rejects.toThrow(SessionUnavailable);
  expect(local).not.toHaveBeenCalled();
  expect(cloud).toHaveBeenCalledTimes(1);
});

test("切号后即使切回原账号，旧结果也失效", async () => {
  restore("a");
  const pending = cloudOnly("a", async signal => {
    restore("b");
    restore("a");
    expect(signal.aborted).toBe(true);
    return "stale";
  });
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});

test("其他窗口通知后立即取消旧身份请求，等候恢复时切号不会改投", async () => {
  restore("a");
  const execute = vi.fn(async () => "stale");
  update({ ...state, busy: true });
  const pending = cloudOnly("a", execute);
  update({ ...state }, true);
  restore("b");
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(execute).not.toHaveBeenCalled();
});
