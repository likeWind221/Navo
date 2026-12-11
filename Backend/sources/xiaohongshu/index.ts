import type { Source, SourceDescriptor, SourceDetail, SourceEntry } from "../contract.js";
import { clearSession, clearSiteData, closeBrowser, readSessionAccount, readSessionStatus, schedulePageSleep } from "./browser.js";
import { detailXiaohongshu } from "./detail.js";
import { feedXiaohongshu } from "./feed.js";
import { loginXiaohongshu } from "./login.js";
import { searchXiaohongshu } from "./search.js";

export function createXiaohongshuSource(): Source {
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
    search(keyword: string, signal: AbortSignal): Promise<readonly SourceEntry[]> {
      return searchXiaohongshu(keyword, signal);
    },
    detail(id: string, token: string | undefined, signal: AbortSignal): Promise<SourceDetail> {
      return detailXiaohongshu(id, token, signal);
    },
    async login(signal): Promise<void> {
      if (await readSessionStatus() === "authorized") return;
      await closeBrowser();
      await loginXiaohongshu(signal);
    },
    async logout(): Promise<void> {
      await clearSiteData();
      await clearSession();
    },
    onIdle: schedulePageSleep,
    close(): Promise<void> {
      return closeBrowser();
    },
  };
}
