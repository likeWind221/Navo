import { useEffect, useSyncExternalStore } from "react";
import { accountAction, AccountBlocked, AccountError } from "../api/auth";
import { watchHost } from "../api/hostIdentity";
import { state, subscribe, update, expire } from "../api/session";

let revision = 0;
let pending = false;
async function run(...args: Parameters<typeof accountAction>) {
  const action = args[0];
  if (state.busy) {
    if (action === "me") pending = true;
    return;
  }
  const current = ++revision;
  update({ ...state, busy: true, message: "" }, action !== "me");
  try {
    const execute = () => accountAction(...args);
    const user = navigator.locks ? await navigator.locks.request("navo-session", execute) : await execute();
    if (current !== revision) return;
    if (!user && state.ownerId && action === "me") expire();
    else update({ user, ownerId: user?.userId ?? null, ready: true, busy: false, message: "", offline: false });
    if (action !== "me") channel?.postMessage("changed");
  } catch (error) {
    if (current !== revision) return;
    if (error instanceof AccountBlocked) {
      update({ ...state, user: null, busy: false, ready: true, offline: true, message: error.message });
      return;
    }
    const offline = !(error instanceof AccountError);
    update({
      ...state, ready: true, busy: false, offline: offline || state.offline,
      message: error instanceof AccountError ? error.message : action === "logout"
        ? "未能确认退出，请联网后重试。" : "暂时无法连接 Navo Cloud，可继续使用本机功能。",
    });
  } finally {
    if (pending) {
      pending = false;
      void run("me");
    }
  }
}

let channel: BroadcastChannel | undefined;
export function useAccountSession() {
  useEffect(() => {
    const restore = () => void run("me");
    const stop = watchHost(restore);
    const offline = () => {
      if (!state.busy) update({ ...state, offline: true, message: "网络已断开，可继续使用本机功能。" });
    };
    channel = new BroadcastChannel("navo-session");
    channel.onmessage = () => {
      // Another window may already have changed the shared Cloud cookie.
      update({ ...state }, true);
      restore();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", restore);
    window.addEventListener("focus", restore);
    if (!state.busy) restore();
    return () => {
      stop();
      channel?.close();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", restore);
      window.removeEventListener("focus", restore);
    };
  }, []);
}

export async function accountChanged(userId: string, relogin: boolean) {
  if (state.user?.userId !== userId) return;
  if (relogin) {
    revision++;
    expire("账号安全信息已更新，请重新登录。");
  } else await run("me");
  channel?.postMessage("changed");
}

export function useAuth() {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  const avatar = Array.from(snapshot.user?.nickname ?? "N")[0]?.toUpperCase();
  return { ...snapshot, avatar, run, clearError: () => update({ ...state, message: "" }) };
}
