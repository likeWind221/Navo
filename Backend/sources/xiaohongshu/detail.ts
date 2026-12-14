import type { Page, Response } from "playwright";
import { SourceError, type SourceComment, type SourceDetail } from "../contract.js";
import { getPage } from "./browser.js";
import { checkBlocked, confirmAuthorized } from "./guard.js";
import { mapComments, mapDetail, noteUrl } from "./map.js";

const detailWaitMs = 15_000;
const commentWaitMs = 4_000;
const commentLimit = 10;

export async function detailXiaohongshu(
  id: string,
  token: string | undefined,
  signal: AbortSignal,
  preview?: (note: SourceDetail) => void,
): Promise<SourceDetail> {
  signal.throwIfAborted();
  const page = await getPage();
  const closePage = () => { void page.close().catch(() => undefined); };
  signal.addEventListener("abort", closePage, { once: true });
  signal.throwIfAborted();

  let captured: SourceComment[] = [];
  let responseVideo: SourceDetail | undefined;
  let hasMore = false;
  let confirmedEmpty = false;
  async function capture(response: Response) {
    const url = new URL(response.url());
    if (!url.hostname.endsWith(".xiaohongshu.com")) return;
    if (url.pathname.endsWith("/feed")) {
      const body = await response.json().catch(() => null);
      if (!Array.isArray(body?.data?.items)) return;
      for (const item of body.data.items) {
        const card = item?.note_card ?? item?.noteCard;
        if ((card?.note_id ?? card?.noteId ?? item?.id) !== id) continue;
        const mapped = mapDetail(card, id);
        if (mapped?.videoUrl) responseVideo = mapped;
      }
      return;
    }
    if (!url.pathname.endsWith("/comment/page")
      || url.searchParams.get("note_id") !== id || url.searchParams.get("cursor")) return;
    const body = await response.json().catch(() => null);
    if (!Array.isArray(body?.data?.comments)) return;
    captured = mapComments(body.data.comments);
    hasMore = body.data.has_more === true;
    confirmedEmpty = body.success === true && body.data.has_more === false && !body.data.comments.length;
  }
  page.on("response", capture);
  try {
    await page.goto(noteUrl(id, token), { waitUntil: "domcontentloaded" });

    const deadline = Date.now() + detailWaitMs;

    while (Date.now() < deadline) {
      signal.throwIfAborted();
      await checkBlocked(page);

      const note = await readNoteState(page, id).catch(() => undefined);
      if (note) {
        const detail = mapDetail(note, id);
        if (detail && detail.id === id) {
          preview?.(detail);
          const [items, videoUrl] = await Promise.all([
            readComments(page, detail, () => captured.length || confirmedEmpty ? captured : undefined).catch(() => []),
            detail.type === "video" && !detail.videoUrl
              ? waitForVideo(page, id, signal, () => responseVideo?.videoUrl)
              : detail.videoUrl,
          ]);
          const total = detail.stats?.comments;
          const unique = uniqueComments(items, detail.author?.id);
          const comments = unique.slice(0, commentLimit);
          const partial = hasMore || unique.length > comments.length || (total ?? 0) > comments.length;
          const commentStatus = comments.length
            ? partial ? "partial" : "ready"
            : total === 0 || (confirmedEmpty && total === undefined) ? "empty" : "unavailable";
          await checkBlocked(page);
          return finish(page, {
            ...detail, ...(videoUrl ? { videoUrl } : {}), commentStatus, ...(comments.length ? { comments } : {}),
          });
        }
      }

      await page.waitForTimeout(250);
    }

    console.error(
      `[xiaohongshu] 未识别的笔记详情: ${new URL(page.url()).pathname} ${await page.title().catch(() => "")}`,
    );
    throw new SourceError("source_unavailable");
  } finally {
    page.off("response", capture);
    signal.removeEventListener("abort", closePage);
    if (signal.aborted && !page.isClosed()) await page.close().catch(() => undefined);
  }
}

async function waitForVideo(page: Page, id: string, signal: AbortSignal, captured: () => string | undefined) {
  const deadline = Date.now() + 6000;
  while (Date.now() < deadline && !page.isClosed()) {
    signal.throwIfAborted();
    if (captured()) return captured();
    await page.waitForTimeout(500);
    await checkBlocked(page);
    const note = await readNoteState(page, id).catch(() => undefined);
    const mapped = mapDetail(note, id);
    if (mapped?.id === id && mapped.videoUrl) return mapped.videoUrl;
  }
  return captured();
}

async function readNoteState(page: Page, id: string): Promise<unknown> {
  return page.evaluate((expected) => {
    const global = globalThis as any;
    if (!new URL(global.location.href).pathname.startsWith(`/explore/${expected}`)) {
      return undefined;
    }
    const state = global.__INITIAL_STATE__?.note;
    const note = state?.value ?? state?._value ?? state;
    const map = note?.noteDetailMap ?? note?.note_detail_map;
    const stored = map?.[expected];
    const container = stored?.value ?? stored?._value ?? stored;
    if (!container) return undefined;
    const detail = container.note?.value ?? container.note?._value ?? container.note ?? container;
    if (typeof detail !== "object" || detail === null) return undefined;
    if (detail.title === undefined && detail.desc === undefined) return undefined;
    if (detail.type !== "video") return detail;
    const player = global.document.querySelector("video");
    const src = player?.currentSrc || player?.src;
    return { ...detail, playerUrl: src };
  }, id);
}

async function readComments(page: Page, detail: SourceDetail, captured: () => SourceComment[] | undefined): Promise<SourceComment[]> {
  if (detail.stats?.comments === 0) return captured() ?? [];
  const deadline = Date.now() + commentWaitMs;
  while (Date.now() < deadline) {
    const firstPage = captured();
    if (firstPage) return firstPage;
    if (page.isClosed()) return [];
    const comments = await readCommentItems(page).catch(() => []);
    if (comments.length > 0) {
      await page.waitForTimeout(300);
      return captured() ?? comments;
    }
    await page.waitForTimeout(300);
  }
  return [];
}

export async function readCommentItems(page: Page): Promise<SourceComment[]> {
  const { embedded, items } = await page.evaluate(() => {
    const win = globalThis as any;
    const doc = win.document;
    const id = win.location.pathname.split("/")[2];
    const state = win.__INITIAL_STATE__?.note;
    const note = state?.value ?? state?._value ?? state;
    const record = (note?.noteDetailMap ?? note?.note_detail_map)?.[id];
    const thread = (record?.value ?? record?._value ?? record)?.comments;
    const list = thread?.list ?? thread?.comments ?? thread;
    const embedded = Array.isArray(list) ? list : [];
    const selected = [...doc.querySelectorAll(".comments-container .comment-item")];
    const items = selected.filter(item => !item.closest(".reply-container")).map(parent => {
      const wrapper = parent.closest(".parent-comment") ?? parent;
      const children = wrapper.querySelectorAll(".reply-container .comment-item");
      const [main, ...replies] = [parent, ...children].map(item => {
        const root = item.querySelector(".comment-inner-container") ?? item;
        const photo = root.querySelector(".avatar img, img.avatar, .avatar-container img, img.avatar-item, .author-wrapper img, a[href*='/user/profile/'] img, .avatar-item img");
        const avatarUrl = [photo?.currentSrc, photo?.getAttribute("data-src"), photo?.src]
          .find(value => typeof value === "string" && /^(https?:)?\/\//i.test(value));
        const authorId = root.querySelector('a[href*="/user/profile/"]')?.pathname?.split("/").pop();
        return {
          id: item.id?.replace(/^comment-/, ""), author: root.querySelector(".author .name")?.textContent,
          authorId, avatarUrl,
          content: (root.querySelector(".content .note-text") ?? root.querySelector(".content"))?.textContent,
          publishedAt: root.querySelector("time")?.dateTime,
          ipLocation: root.querySelector(".date .location")?.textContent,
          likes: root.querySelector(".interactions .like .count")?.textContent,
        };
      });
      return { ...main, replies };
    });
    return { embedded, items };
  });
  const rendered = mapComments(items);
  const structured = mapComments(embedded);
  if (!structured.length) return rendered;
  const byId = new Map(rendered.filter(item => item.id).map(item => [item.id, item]));
  const merged = structured.map(item => {
    const match = item.id ? byId.get(item.id) : undefined;
    if (match) byId.delete(item.id!);
    return { ...match, ...item };
  });
  return [...merged, ...byId.values()];
}

async function finish(page: Page, detail: SourceDetail): Promise<SourceDetail> {
  await confirmAuthorized(page);
  return detail;
}

function uniqueComments(items: SourceComment[], owner?: string) {
  const seen = new Set<string>();
  const comments: SourceComment[] = [];
  function mark(item: SourceComment): SourceComment {
    return {
      ...item,
      ...(item.authorId && owner ? { isAuthor: item.authorId === owner } : {}),
      ...(item.replies ? { replies: item.replies.map(mark) } : {}),
    };
  }
  for (const item of items) {
    const key = item.id ?? JSON.stringify([item.authorId ?? item.author, item.content, item.publishedAt]);
    if (seen.has(key)) continue;
    seen.add(key);
    comments.push(mark(item));
  }
  return comments;
}
