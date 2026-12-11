import type { Page } from "playwright";
import { SourceError, type SourceComment, type SourceDetail } from "../contract.js";
import { getPage } from "./browser.js";
import { checkBlocked, confirmAuthorized } from "./guard.js";
import { mapDetail, noteUrl, parseCount } from "./map.js";

const detailWaitMs = 15_000;
const commentWaitMs = 4_000;
const commentLimit = 10;

export async function detailXiaohongshu(
  id: string,
  token: string | undefined,
  signal: AbortSignal,
): Promise<SourceDetail> {
  signal.throwIfAborted();
  const page = await getPage();
  const closePage = () => { void page.close().catch(() => undefined); };
  signal.addEventListener("abort", closePage, { once: true });
  signal.throwIfAborted();

  try {
    await page.goto(noteUrl(id, token), { waitUntil: "domcontentloaded" });

    const deadline = Date.now() + detailWaitMs;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      await checkBlocked(page);

      const note = await readNoteState(page, id).catch(() => undefined);
      if (note) {
        const detail = mapDetail(note, id);
        if (detail) {
          const comments = await readComments(page, detail).catch(() => []);
          await checkBlocked(page);
          return finish(page, comments.length > 0 ? { ...detail, comments } : detail);
        }
      }

      await page.waitForTimeout(250);
    }

    console.error(
      `[xiaohongshu] 未识别的笔记详情: ${new URL(page.url()).pathname} ${await page.title().catch(() => "")}`,
    );
    throw new SourceError("source_unavailable");
  } finally {
    signal.removeEventListener("abort", closePage);
    if (signal.aborted && !page.isClosed()) await page.close().catch(() => undefined);
  }
}

async function readNoteState(page: Page, id: string): Promise<unknown> {
  return page.evaluate((expected) => {
    const global = globalThis as any;
    const unwrap = (value: any) =>
      value?.value !== undefined ? value.value
        : value?._value !== undefined ? value._value : value;
    if (!new URL(global.location.href).pathname.startsWith(`/explore/${expected}`)) {
      return undefined;
    }
    const note = unwrap(global.__INITIAL_STATE__?.note);
    const map = note?.noteDetailMap ?? note?.note_detail_map;
    const container = map ? unwrap(map[expected]) : undefined;
    if (!container) return undefined;
    const detail = unwrap(container.note) ?? container;
    if (typeof detail !== "object" || detail === null) return undefined;
    return detail.title === undefined && detail.desc === undefined ? undefined : detail;
  }, id);
}

async function readComments(page: Page, detail: SourceDetail): Promise<SourceComment[]> {
  if (!detail.stats?.comments) return [];
  const deadline = Date.now() + commentWaitMs;
  while (Date.now() < deadline) {
    const comments = await readCommentItems(page).catch(() => []);
    if (comments.length > 0) return comments;
    await page.waitForTimeout(300);
  }
  return [];
}

async function readCommentItems(page: Page): Promise<SourceComment[]> {
  const items = await page.evaluate((limit) => {
    const doc = (globalThis as any).document;
    const selected = [...doc.querySelectorAll(".comments-container .comment-item")]
      .filter((item: any) => !item.closest(".reply-container"))
      .slice(0, limit);
    const read = (item: any, selector: string) =>
      item.querySelector(selector)?.textContent?.trim() ?? "";

    return selected.flatMap((item: any) => {
      const author = read(item, ".author .name");
      const content = read(item, ".content .note-text") || read(item, ".content");
      if (!content) return [];
      return [{ author, content, likes: read(item, ".interactions .like .count") }];
    });
  }, commentLimit) as readonly { author: string; content: string; likes: string }[];

  return items.map((item) => {
    const likes = parseCount(item.likes);
    return {
      ...(item.author ? { author: item.author } : {}),
      content: item.content,
      ...(likes !== undefined ? { likes } : {}),
    };
  });
}

async function finish(page: Page, detail: SourceDetail): Promise<SourceDetail> {
  await confirmAuthorized(page);
  return detail;
}
