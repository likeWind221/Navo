import { chromium } from "playwright";
import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";
import { detailXiaohongshu, moreComments, readCommentItems } from "../sources/xiaohongshu/detail.js";

const browser = vi.hoisted(() => ({ getPage: vi.fn() }));
vi.mock("../sources/xiaohongshu/browser.js", () => browser);
vi.mock("../sources/xiaohongshu/guard.js", () => ({
  checkBlocked: vi.fn(), confirmAuthorized: vi.fn(),
}));

it.each([
  { count: 12, status: "partial" },
  { count: 1, status: "ready" },
  { count: 0, status: "empty" },
  { count: -1, status: "unavailable" },
])("reads first-page comments without another navigation: $status", async ({ count, status }) => {
  const page = Object.assign(new EventEmitter(), {
    url: () => "https://www.xiaohongshu.com/explore/abc",
    goto: vi.fn(async () => {
      if (count < 0) return;
      page.emit("response", {
        url: () => "https://example.xiaohongshu.com/api/sns/web/v2/comment/page?note_id=abc&cursor=",
        json: async () => ({ success: true, data: {
          has_more: false,
          comments: Array.from({ length: count }, (_, i) => ({
            content: "评论" + i, user_info: { user_id: "owner" },
          })),
        } }),
      });
    }),
    evaluate: vi.fn(async () => ({ title: "笔记", user: { userId: "owner", nickname: "作者" } })),
    isClosed: () => count < 0,
  });
  browser.getPage.mockResolvedValue(page);
  const preview = vi.fn();
  const result = await detailXiaohongshu("abc", undefined, new AbortController().signal, preview);
  expect(preview).toHaveBeenCalledWith(expect.objectContaining({ title: "笔记" }));
  expect(preview.mock.calls[0][0]).not.toHaveProperty("comments");
  if (count === 12) {
    const next = await moreComments("abc", result.nextCursor!, new AbortController().signal);
    expect(next.comments).toHaveLength(2);
    expect(next.nextCursor).toBeUndefined();
    await expect(moreComments("abc", result.nextCursor!, new AbortController().signal)).rejects.toThrow();
  }
  expect(result.commentStatus).toBe(status);
  expect(result.comments?.length ?? 0).toBe(Math.max(0, Math.min(count, 10)));
  if (count > 0) expect(result.comments?.[0]?.isAuthor).toBe(true);
  expect(page.goto).toHaveBeenCalledTimes(1);
  expect(page.listenerCount("response")).toBe(0);
});

it("extracts nested comments and avatar-item images in a local browser", async () => {
  const instance = await chromium.launch();
  try {
    const page = await instance.newPage();
    await page.route("**/*", route => route.abort());
    await page.setContent(`<div class="comments-container"><div class="parent-comment">
      <div class="comment-item" id="comment-1"><div class="comment-inner-container">
        <a href="https://example.com/user/profile/a"><img class="avatar-item" src="https://example.com/image.jpg"></a>
        <div class="author"><b class="name">读者</b></div><div class="content">主评论</div>
      </div></div>
      <div class="reply-container"><div class="comment-item"><div class="content">楼中楼</div></div></div>
    </div></div>`);
    expect(await readCommentItems(page)).toEqual([{
      id: "1", authorId: "a", author: "读者", avatarUrl: "https://example.com/image.jpg",
      content: "主评论", replies: [{ content: "楼中楼" }],
    }]);
  } finally {
    await instance.close();
  }
});

it("advances once on the same page, skips duplicates and refuses stale cursors", async () => {
  const response = (items: string[], more: boolean) => ({
    url: () => "https://example.xiaohongshu.com/api/sns/web/v2/comment/page?note_id=abc",
    json: async () => ({ data: { has_more: more, comments: items.map(id => ({ id, content: id })) } }),
  });
  const page = Object.assign(new EventEmitter(), {
    url: () => "https://www.xiaohongshu.com/explore/abc",
    goto: vi.fn(async () => { page.emit("response", response(["a"], true)); }),
    evaluate: vi.fn(async () => ({ title: "正文" })),
    waitForResponse: vi.fn(async () => response(["a", "b"], false)),
  });
  browser.getPage.mockResolvedValue(page);
  const signal = new AbortController().signal;
  const initial = await detailXiaohongshu("abc", undefined, signal);
  await expect(moreComments("other", initial.nextCursor!, signal)).rejects.toThrow();
  const next = await moreComments("abc", initial.nextCursor!, signal);
  expect(next.comments.map(item => item.id)).toEqual(["b"]);
  expect(next.nextCursor).toBeUndefined();
  expect(page.goto).toHaveBeenCalledTimes(1);
  expect(page.waitForResponse).toHaveBeenCalledTimes(1);
  expect(page.evaluate).toHaveBeenCalledTimes(2);
});

it("delivers text first and picks up a late player URL without navigating again", async () => {
  const initial = { title: "视频", type: "video", interactInfo: { commentCount: 0 } };
  const page = Object.assign(new EventEmitter(), {
    goto: vi.fn(), isClosed: () => false, waitForTimeout: vi.fn(),
    evaluate: vi.fn().mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({ ...initial, playerUrl: "blob:private" })
      .mockResolvedValueOnce({ ...initial, playerUrl: "https://example.com/video.mp4" }),
  });
  browser.getPage.mockResolvedValue(page);
  const preview = vi.fn();
  const note = await detailXiaohongshu("abc", undefined, new AbortController().signal, preview);
  expect(preview.mock.calls[0][0]).not.toHaveProperty("videoUrl");
  expect(note.videoUrl).toBe("https://example.com/video.mp4");
  expect(page.goto).toHaveBeenCalledTimes(1);
});

it("uses only a matching note from the page's feed response", async () => {
  const page = Object.assign(new EventEmitter(), {
    goto: vi.fn(async () => {
      page.emit("response", {
        url: () => "https://example.xiaohongshu.com/api/sns/web/v1/feed",
        json: async () => ({ data: { items: ["other", "abc"].map(id => ({ id, note_card: {
          type: "video", video: { media: { stream: { h264: [{ master_url: "https://example.com/" + id }] } } },
        } })) } }),
      });
    }),
    isClosed: () => false,
    evaluate: vi.fn(async () => ({ title: "视频", type: "video", interactInfo: { commentCount: 0 } })),
  });
  browser.getPage.mockResolvedValue(page);
  const note = await detailXiaohongshu("abc", undefined, new AbortController().signal);
  expect(note.videoUrl).toBe("https://example.com/abc");
});
