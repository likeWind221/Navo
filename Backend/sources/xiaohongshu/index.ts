import type { Source, SourceDescriptor, SourceDetail, SourceEntry } from "../contract.js";
import { closeBrowser, readSessionStatus } from "./browser.js";
import { detailXiaohongshu } from "./detail.js";
import { feedXiaohongshu } from "./feed.js";
import { searchXiaohongshu } from "./search.js";

export function createXiaohongshuSource(): Source {
  return {
    id: "xiaohongshu",
    async describe(): Promise<SourceDescriptor> {
      return {
        id: "xiaohongshu",
        name: "小红书",
        capabilities: ["feed", "search", "detail"],
        status: await readSessionStatus(),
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
    close(): Promise<void> {
      return closeBrowser();
    },
  };
}
