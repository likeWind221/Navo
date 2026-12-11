import { useCallback, useEffect, useRef, useState } from "react";
import { HttpError } from "../api/api.js";
import type { FeedSnapshotV1 } from "../api/feed.js";
import { listSources, loginSource, logoutSource, type SourceDescriptor } from "../api/sources.js";
import { loadFeed, loading, type FeedState } from "./feed";

interface SourceTab {
  readonly keyword: string;
  readonly state: FeedState;
  readonly previous?: FeedSnapshotV1 | undefined;
}

const home: SourceTab = { keyword: "", state: loading };
const homeCacheKey = "navo:xhs:home-v1";

function isReload(): boolean {
  if (typeof performance === "undefined") return false;
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return navigation?.type === "reload";
}

function readHomeCache(): FeedSnapshotV1 | undefined {
  if (typeof sessionStorage === "undefined") return undefined;
  try {
    const raw = sessionStorage.getItem(homeCacheKey);
    if (raw === null) return undefined;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return undefined;
    const snapshot = (parsed as { readonly snapshot?: unknown }).snapshot;
    if (typeof snapshot !== "object" || snapshot === null) return undefined;
    if (!Array.isArray((snapshot as { readonly entries?: unknown }).entries)) return undefined;
    return snapshot as FeedSnapshotV1;
  } catch {
    return undefined;
  }
}

function writeHomeCache(snapshot: FeedSnapshotV1): void {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(homeCacheKey, JSON.stringify({ snapshot }));
  } catch {
    return;
  }
}

export function useSourceTabs(enabled: boolean, connected: boolean, onExpired: () => void) {
  const [initial] = useState<{ readonly restored: boolean; readonly tab: SourceTab }>(() => {
    if (enabled && isReload()) {
      const snapshot = readHomeCache();
      if (snapshot !== undefined) {
        return { restored: true, tab: { keyword: home.keyword, state: { type: "ready", snapshot } } };
      }
    }
    return { restored: false, tab: home };
  });
  const [tabs, setTabs] = useState<readonly SourceTab[]>([initial.tab]);
  const [selected, setSelected] = useState(home.keyword);
  const restored = useRef(initial.restored);
  const pending = useRef(new Map<string, AbortController>());
  const active = tabs.find(tab => tab.keyword === selected) ?? home;

  const request = useCallback((keyword: string) => {
    if (pending.current.has(keyword)) return;
    const controller = new AbortController();
    pending.current.set(keyword, controller);

    const feed = keyword === home.keyword ? { recommendations: true } as const : { sourceKeyword: keyword };
    void loadFeed(feed, controller.signal).then(state => {
      if (controller.signal.aborted) return;
      pending.current.delete(keyword);
      if (state.type === "failed" && state.loginRequired) {
        onExpired();
        return;
      }
      if (keyword === home.keyword && state.type === "ready") writeHomeCache(state.snapshot);
      setTabs(current => current.map(tab => tab.keyword === keyword
        ? { keyword, state, previous: state.type === "ready" ? undefined : tab.previous }
        : tab));
    });
  }, [onExpired]);

  useEffect(() => {
    if (!enabled || !connected) return;
    const requests = pending.current;
    let mounted = true;
    queueMicrotask(() => {
      if (mounted && !restored.current) request(home.keyword);
    });
    return () => {
      mounted = false;
      for (const controller of requests.values()) controller.abort();
      requests.clear();
    };
  }, [connected, enabled, request]);

  const reset = useCallback(() => {
    for (const controller of pending.current.values()) controller.abort();
    pending.current.clear();
    restored.current = false;
    setTabs([home]);
    setSelected(home.keyword);
    try {
      sessionStorage.removeItem(homeCacheKey);
    } catch {
      return;
    }
  }, []);

  function search(input: string): void {
    const keyword = input.trim();
    if (keyword === home.keyword) return;
    setSelected(keyword);
    if (tabs.some(tab => tab.keyword === keyword) || pending.current.has(keyword)) return;
    setTabs(current => [...current, { keyword, state: loading }]);
    request(keyword);
  }

  function refresh(): void {
    const { keyword, state, previous } = active;
    if (pending.current.has(keyword)) return;
    setTabs(current => current.map(tab => tab.keyword === keyword
      ? { keyword, state: loading, previous: state.type === "ready" ? state.snapshot : previous }
      : tab));
    request(keyword);
  }

  function close(keyword: string): string | undefined {
    const index = tabs.findIndex(tab => tab.keyword === keyword);
    if (index <= 0) return;

    pending.current.get(keyword)?.abort();
    pending.current.delete(keyword);
    setTabs(current => current.filter(tab => tab.keyword !== keyword));
    if (selected !== keyword) return;

    const next = tabs[index - 1]?.keyword ?? home.keyword;
    setSelected(next);
    return next;
  }

  return { tabs, active, select: setSelected, search, refresh, close, reset };
}

const sourceId = "xiaohongshu";

export function useSourceSession(enabled: boolean) {
  const [source, setSource] = useState<SourceDescriptor>();
  const [pending, setPending] = useState<"status" | "login" | "logout">();
  const [error, setError] = useState<string>();
  const [statusAttempt, setStatusAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void listSources(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      const descriptor = result.sources.find(item => item.id === sourceId);
      if (!descriptor) throw new Error("Missing source");
      setSource(descriptor);
    }).catch(() => {
      if (!controller.signal.aborted) setError("无法读取小红书连接状态，请重试。");
    }).finally(() => {
      if (!controller.signal.aborted) setPending(undefined);
    });
    return () => controller.abort();
  }, [enabled, statusAttempt]);

  const expire = useCallback(() => {
    setSource(current => current && { ...current, status: "expired" });
  }, []);

  function retryStatus(): void {
    setError(undefined);
    setPending("status");
    setStatusAttempt(attempt => attempt + 1);
  }

  async function change(action: "login" | "logout", onChanged: () => void): Promise<void> {
    if (pending || !source) return;
    setPending(action);
    setError(undefined);
    try {
      if (action === "logout") {
        await logoutSource(sourceId);
        onChanged();
        setSource({ id: source.id, name: source.name, capabilities: source.capabilities, status: "not-connected" });
      } else {
        const connected = await loginSource(sourceId);
        onChanged();
        setSource(connected);
      }
    } catch (failure) {
      setError(action === "logout" ? "退出失败，请重试。"
        : failure instanceof HttpError && failure.status === 504 ? "扫码超时，请重新登录。"
        : "扫码登录未完成，请重新打开登录窗口。");
    } finally {
      setPending(undefined);
    }
  }

  return { source, pending, error, expire, retryStatus, change };
}
