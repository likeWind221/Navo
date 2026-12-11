import type { Page } from "playwright";
import { SourceError, type SourceEntry } from "../contract.js";
import { getPage } from "./browser.js";
import { readCards } from "./cards.js";
import { checkBlocked, confirmAuthorized } from "./guard.js";
import { mapFeeds } from "./map.js";

const feedUrl = "https://www.xiaohongshu.com/explore";
const feedWaitMs = 15_000;

export async function feedXiaohongshu(signal: AbortSignal): Promise<readonly SourceEntry[]> {
  signal.throwIfAborted();
  const page = await getPage({ skipMedia: true });
  const closePage = () => { void page.close().catch(() => undefined); };
  signal.addEventListener("abort", closePage, { once: true });
  signal.throwIfAborted();

  try {
    await page.goto(feedUrl, { waitUntil: "domcontentloaded" });

    const deadline = Date.now() + feedWaitMs;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      await checkBlocked(page);

      const feeds = await readFeedState(page).catch(() => undefined);
      if (feeds) {
        const entries = mapFeeds(feeds);
        if (entries.length > 0) return finish(page, entries);
      }

      await page.waitForTimeout(250);
    }

    const entries = await readCards(page);
    if (entries.length > 0) return finish(page, entries);

    console.error(`[xiaohongshu] 未识别的推荐页: ${page.url()} ${await page.title().catch(() => "")}`);
    throw new SourceError("source_unavailable");
  } finally {
    signal.removeEventListener("abort", closePage);
    if (signal.aborted && !page.isClosed()) await page.close().catch(() => undefined);
  }
}

async function readFeedState(page: Page): Promise<readonly unknown[] | undefined> {
  return page.evaluate(() => {
    const global = globalThis as any;
    const unwrap = (value: any) =>
      value?.value !== undefined ? value.value
        : value?._value !== undefined ? value._value : value;
    if (!new URL(global.location.href).pathname.startsWith("/explore")) return undefined;
    const feed = unwrap(global.__INITIAL_STATE__?.feed);
    if (!feed) return undefined;
    if (unwrap(feed.isFetching)) return undefined;
    const feeds = unwrap(feed.feeds);
    return Array.isArray(feeds) && feeds.length > 0 ? feeds : undefined;
  }) as Promise<readonly unknown[] | undefined>;
}

async function finish(page: Page, entries: readonly SourceEntry[]): Promise<readonly SourceEntry[]> {
  await confirmAuthorized(page);
  return entries;
}
