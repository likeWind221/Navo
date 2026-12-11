import type { Page, Response } from "playwright";
import { SourceError, type SourceEntry } from "../contract.js";
import { getPage } from "./browser.js";
import { readCards } from "./cards.js";
import { checkBlocked, confirmAuthorized } from "./guard.js";
import {
  mapFeeds,
  parseSearchResponse,
  type SearchPayload,
} from "./map.js";

const searchUrl = "https://www.xiaohongshu.com/search_result";
const searchWaitMs = 15_000;

type PageState =
  | { readonly kind: "pending" }
  | { readonly kind: "ready"; readonly feeds: readonly unknown[] }
  | { readonly kind: "empty" }
  | { readonly kind: "failed" };

export async function searchXiaohongshu(
  keyword: string,
  signal: AbortSignal,
): Promise<readonly SourceEntry[]> {
  signal.throwIfAborted();
  const page = await getPage({ skipMedia: true });
  const closePage = () => { void page.close().catch(() => undefined); };
  signal.addEventListener("abort", closePage, { once: true });
  signal.throwIfAborted();

  let payload: SearchPayload | undefined;
  const onResponse = (response: Response) => {
    void readSearchResponse(response, keyword).then((value) => {
      if (value) payload = value;
    });
  };
  page.on("response", onResponse);

  try {
    const target = new URL(searchUrl);
    target.searchParams.set("keyword", keyword);
    target.searchParams.set("source", "web_explore_feed");
    await page.goto(target.toString(), { waitUntil: "domcontentloaded" });

    const deadline = Date.now() + searchWaitMs;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      await checkBlocked(page);

      let state: PageState;
      try {
        state = await readPageState(page, keyword);
      } catch {
        await page.waitForTimeout(100);
        continue;
      }

      if (state.kind === "ready") return finish(page, mapFeeds(state.feeds));
      if (state.kind === "empty" && payload?.kind === "empty") return finish(page, []);
      if (state.kind === "failed" && payload?.kind === "error") {
        throw new SourceError("source_unavailable");
      }
      if (payload?.kind === "ok") return finish(page, mapFeeds(payload.items));

      await page.waitForTimeout(250);
    }

    return fallback(page);
  } finally {
    signal.removeEventListener("abort", closePage);
    page.off("response", onResponse);
    if (signal.aborted && !page.isClosed()) await page.close().catch(() => undefined);
  }
}

async function readPageState(page: Page, keyword: string): Promise<PageState> {
  return page.evaluate((expected) => {
    const global = globalThis as any;
    const unwrap = (value: any) =>
      value?.value !== undefined ? value.value
        : value?._value !== undefined ? value._value : value;
    const search = global.__INITIAL_STATE__?.search;
    const currentKeyword = unwrap(search?.searchContext)?.keyword;
    const urlKeyword = new URL(global.location.href).searchParams.get("keyword");
    if (currentKeyword !== undefined ? currentKeyword !== expected : urlKeyword !== expected) {
      return { kind: "pending" as const };
    }

    const feeds = unwrap(search?.feeds);
    const state = unwrap(search?.state);
    if (Array.isArray(feeds) && feeds.length > 0 && state !== "loading" && state !== "error") {
      return { kind: "ready" as const, feeds };
    }
    if (Array.isArray(feeds) && feeds.length === 0 && state !== "loading") {
      return { kind: "empty" as const };
    }
    if (state === "error") return { kind: "failed" as const };
    return { kind: "pending" as const };
  }, keyword) as Promise<PageState>;
}

async function readSearchResponse(
  response: Response,
  keyword: string,
): Promise<SearchPayload | undefined> {
  const request = response.request();
  if (request.method() !== "POST") return undefined;
  const path = new URL(response.url()).pathname;
  if (path !== "/api/sns/web/v1/search/notes" && path !== "/api/sns/web/v2/search/notes") {
    return undefined;
  }

  const body = request.postData();
  if (body) {
    try {
      const input = JSON.parse(body) as { keyword?: unknown; page?: unknown };
      if (input.keyword !== keyword || (input.page !== undefined && input.page !== 1)) {
        return undefined;
      }
    } catch {
      return undefined;
    }
  }

  if (!response.ok()) {
    return { kind: "error", message: `搜索请求失败（HTTP ${response.status()}）` };
  }
  try {
    return parseSearchResponse(await response.json());
  } catch (error) {
    return {
      kind: "error",
      message: error instanceof Error ? error.message : "搜索响应无法解析",
    };
  }
}

async function finish(page: Page, entries: readonly SourceEntry[]): Promise<readonly SourceEntry[]> {
  await confirmAuthorized(page);
  return entries;
}

async function fallback(page: Page): Promise<readonly SourceEntry[]> {
  await checkBlocked(page);
  const entries = await readCards(page);
  if (entries.length > 0) return finish(page, entries);

  const text = await page.locator("body").innerText().catch(() => "");
  if (/暂无|没有找到|无相关结果/.test(text)) return finish(page, []);

  console.error(`[xiaohongshu] 未识别的搜索页: ${page.url()} ${await page.title().catch(() => "")}`);
  throw new SourceError("source_unavailable");
}
