import type { Source, SourceDescriptor, SourceDetail, SourceEntry } from "../contract.js";
import { clearSession, clearSiteData, closeBrowser, readSessionAccount, readSessionStatus, schedulePageSleep } from "./browser.js";
import { detailXiaohongshu, moreComments } from "./detail.js";
import { feedXiaohongshu } from "./feed.js";
import { loginXiaohongshu } from "./login.js";
import { searchXiaohongshu } from "./search.js";

function publicDetail(entry: SourceDetail): SourceDetail {
  const url = new URL(entry.url);
  url.searchParams.delete("xsec_token");
  return { ...entry, url: url.href };
}

export function createXiaohongshuSource(): Source {
  const tokens = new Map<string, string>();
  let owner: string | undefined;

  async function syncAccount() {
    const account = await readSessionStatus() === "authorized" ? await readSessionAccount() : undefined;
    if (!account || owner !== account) tokens.clear();
    owner = account;
  }

  function remember(entry: SourceEntry, fallback?: string) {
    const token = new URL(entry.url).searchParams.get("xsec_token") || fallback;
    if (!owner || !token) return;
    tokens.delete(entry.id);
    tokens.set(entry.id, token);
    if (tokens.size > 500) tokens.delete(tokens.keys().next().value!);
  }

  return {
    id: "xiaohongshu",
    async describe(): Promise<SourceDescriptor> {
      const status = await readSessionStatus();
      return {
        id: "xiaohongshu",
        name: "小红书",
        capabilities: ["feed", "search", "detail", "login"],
        status,
        ...(status === "authorized" ? { accountName: await readSessionAccount() } : {}),
      };
    },
    feed(signal: AbortSignal): Promise<readonly SourceEntry[]> {
      return feedXiaohongshu(signal);
    },
    async search(keyword: string, signal: AbortSignal): Promise<readonly SourceEntry[]> {
      const entries = await searchXiaohongshu(keyword, signal);
      await syncAccount();
      for (const entry of entries) remember(entry);
      return entries;
    },
    async detail(id, token, signal, preview) {
      await syncAccount();
      const entry = await detailXiaohongshu(id, token ?? tokens.get(id), signal,
        preview && (body => preview(publicDetail(body))));
      if (entry.id === id) remember(entry, token);
      return publicDetail(entry);
    },
    comments: moreComments,
    async login(signal): Promise<void> {
      if (await readSessionStatus() === "authorized") return;
      tokens.clear();
      await closeBrowser();
      await loginXiaohongshu(signal);
    },
    async logout(): Promise<void> {
      tokens.clear();
      await clearSiteData();
      await clearSession();
    },
    onIdle: schedulePageSleep,
    close(): Promise<void> {
      tokens.clear();
      return closeBrowser();
    },
  };
}
