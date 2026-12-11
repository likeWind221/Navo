import type { Page } from "playwright";
import type { SourceEntry } from "../contract.js";
import { notePublishTime, noteUrl, parseCount } from "./map.js";

export async function readCards(page: Page): Promise<SourceEntry[]> {
  const selector = await page.locator("section.note-item").count() > 0
    ? "section.note-item"
    : ".note-item";
  const cards = page.locator(selector);
  const count = await cards.count();
  const entries: SourceEntry[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < count; index += 1) {
    const card = cards.nth(index);
    const href = await card.locator("a.cover, a[href*='/explore/'], a[href*='/search_result/']")
      .first()
      .getAttribute("href")
      .catch(() => null);
    if (!href) continue;
    const parsed = parseHref(href);
    if (!parsed || seen.has(parsed.id)) continue;

    const title = (await card.locator(".title, .footer .title").first()
      .innerText().catch(() => "")).trim();
    const authorName = (await card.locator(".author .name, .author-wrapper .name").first()
      .innerText().catch(() => "")).trim();
    const { avatarUrl, likesText } = await card.evaluate(element => ({
      avatarUrl: element.querySelector(".author img, .author-wrapper img")?.getAttribute("src"),
      likesText: element.querySelector(".like-wrapper .count, .like-wrapper .like-count")?.textContent
        ?? element.querySelector(".like-wrapper")?.textContent,
    })).catch(() => ({ avatarUrl: undefined, likesText: undefined }));
    const likes = parseCount(likesText);
    const cover = await card.locator("img").first().getAttribute("src").catch(() => null);
    const video = await card.locator(".play-icon, .video-icon").count() > 0;

    seen.add(parsed.id);
    const publishedAt = notePublishTime(parsed.id);
    entries.push({
      id: parsed.id,
      title,
      type: video ? "video" : "unknown",
      url: noteUrl(parsed.id, parsed.token),
      ...(authorName ? {
        author: {
          name: authorName,
          ...(avatarUrl ? { avatarUrl: avatarUrl.startsWith("//") ? `https:${avatarUrl}` : avatarUrl } : {}),
        },
      } : {}),
      ...(likes === undefined ? {} : { stats: { likes } }),
      ...(cover ? { cover } : {}),
      ...(publishedAt ? { publishedAt } : {}),
    });
  }

  return entries;
}

function parseHref(href: string): { id: string; token?: string } | undefined {
  try {
    const url = new URL(href, "https://www.xiaohongshu.com");
    const match = url.pathname.match(/\/(?:explore|search_result|discovery\/item)\/([^/?#]+)/);
    if (!match) return undefined;
    const token = url.searchParams.get("xsec_token") ?? undefined;
    return {
      id: decodeURIComponent(match[1]),
      ...(token ? { token } : {}),
    };
  } catch {
    return undefined;
  }
}
