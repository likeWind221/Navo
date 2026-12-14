import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  classifyBlockedPath,
  mapComments,
  mapDetail,
  mapFeed,
  mapFeeds,
  notePublishTime,
  noteUrl,
  parseCount,
  parseSearchResponse,
} from "../sources/xiaohongshu/map.js";

it("removes the saved session and browser profile before allowing a fresh login", async () => {
  const directory = await mkdtemp(join(tmpdir(), "navo-xhs-logout-"));
  const profile = join(directory, "profile");
  vi.stubEnv("NAVO_XHS_PROFILE", profile);
  try {
    const { createXiaohongshuSource } = await import("../sources/xiaohongshu/index.js");
    const { loginImage, writeSession } = await import("../sources/xiaohongshu/browser.js");
    await mkdir(profile);
    await writeFile(join(profile, "Cookies"), "old session");
    await writeFile(loginImage, "old QR");
    await writeSession("authorized", "旧账号");

    const source = createXiaohongshuSource();
    expect(await source.describe()).toMatchObject({ status: "authorized", accountName: "旧账号" });
    await source.logout?.();
    await expect(source.describe()).resolves.toMatchObject({ status: "not-connected" });
    expect(await source.describe()).not.toHaveProperty("accountName");
    await expect(mkdir(profile)).resolves.toBeUndefined();
    await expect(writeFile(loginImage, "", { flag: "wx" })).resolves.toBeUndefined();
    const { signal } = new AbortController();
    await expect(source.feed(signal)).rejects.toMatchObject({ code: "source_login_required" });
    await expect(source.search("Alpha", signal)).rejects.toMatchObject({ code: "source_login_required" });
    await expect(source.detail("123", undefined, signal)).rejects.toMatchObject({ code: "source_login_required" });
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

const camelFeed = {
  id: "note-1",
  xsecToken: "token-1",
  modelType: "note",
  noteCard: {
    type: "normal",
    displayTitle: "  标题  ",
    user: { userId: "user-1", nickname: "作者", avatar: "https://img.example/avatar.jpg" },
    interactInfo: { likedCount: "1.2万" },
    cover: { urlDefault: "https://img.example/cover.jpg" },
  },
};

describe("xiaohongshu mapping", () => {
  it("maps page-state feeds with tokens", () => {
    expect(mapFeed(camelFeed)).toEqual({
      id: "note-1",
      title: "标题",
      type: "note",
      url: "https://www.xiaohongshu.com/explore/note-1?xsec_token=token-1&xsec_source=pc_search",
      author: { id: "user-1", name: "作者", avatarUrl: "https://img.example/avatar.jpg" },
      cover: "https://img.example/cover.jpg",
      stats: { likes: 12_000 },
    });
  });

  it("maps API responses with snake_case fields", () => {
    expect(mapFeed({
      id: "note-2",
      xsec_token: "token-2",
      note_card: {
        note_id: "note-2",
        type: "video",
        display_title: "视频标题",
        user: { user_id: "user-2", nickname: "视频作者", avatar_url: "//img.example/video-avatar.jpg" },
        interact_info: { liked_count: "0" },
        cover: { url_default: "https://img.example/video.jpg" },
        time: 1_700_000_000_000,
      },
    })).toEqual({
      id: "note-2",
      title: "视频标题",
      type: "video",
      url: "https://www.xiaohongshu.com/explore/note-2?xsec_token=token-2&xsec_source=pc_search",
      author: { id: "user-2", name: "视频作者", avatarUrl: "https://img.example/video-avatar.jpg" },
      stats: { likes: 0 },
      cover: "https://img.example/video.jpg",
      publishedAt: new Date(1_700_000_000_000).toISOString(),
    });
  });

  it("filters non-note cards and malformed entries", () => {
    expect(mapFeed({ id: "live", modelType: "live_v2" })).toBeUndefined();
    expect(mapFeed({ id: "hot", modelType: "hot_query" })).toBeUndefined();
    expect(mapFeed({ modelType: "note", noteCard: { type: "normal" } })).toBeUndefined();
    expect(mapFeed({ id: "empty-card", modelType: "note" })).toBeUndefined();
  });

  it("deduplicates entries and omits empty optional fields", () => {
    const entries = mapFeeds([
      camelFeed,
      camelFeed,
      {
        id: "note-3",
        modelType: "note",
        noteCard: { type: "normal", displayTitle: "", user: { userId: "user-3" } },
      },
    ]);

    expect(entries.map(({ id }) => id)).toEqual(["note-1", "note-3"]);
    expect(entries[1]).not.toHaveProperty("author");
    expect(entries[1]).not.toHaveProperty("cover");
    expect(entries[1].title).toBe("");
  });

  it("derives publish time from the note id when the card has none", () => {
    expect(mapFeed({
      id: "6a2b79340000000008030913",
      modelType: "note",
      noteCard: { type: "normal", displayTitle: "无时间字段" },
    })?.publishedAt).toBe("2026-06-12T03:12:52.000Z");

    expect(mapFeed({
      id: "6a2b79340000000008030913",
      modelType: "note",
      noteCard: { type: "normal", displayTitle: "显式时间优先", time: 1_700_000_000_000 },
    })?.publishedAt).toBe(new Date(1_700_000_000_000).toISOString());
  });

  it("rejects non-object-id notes and implausible prefixes", () => {
    expect(notePublishTime("note-1")).toBeUndefined();
    expect(notePublishTime("6a2b7934")).toBeUndefined();
    expect(notePublishTime("000000000000000000000000")).toBeUndefined();
    expect(notePublishTime("ffffffff0000000000000000")).toBeUndefined();
    expect(notePublishTime("6A2B79340000000008030913")).toBe("2026-06-12T03:12:52.000Z");
    expect(mapFeed({
      id: "note-4",
      modelType: "note",
      noteCard: { type: "normal", displayTitle: "短 id" },
    })).not.toHaveProperty("publishedAt");
  });

  it("maps note detail fields and interaction counts", () => {
    const detail = mapDetail({
      noteId: "6a2b79340000000008030913",
      title: "  做 TS Agent  ",
      type: "normal",
      desc: "正文内容",
      time: 1_700_000_000_000,
      ipLocation: "上海",
      user: { userId: "user-1", nickname: "作者" },
      imageList: [
        { urlDefault: "https://img.example/1.jpg" },
        { infoList: [{ url: "https://img.example/2.jpg" }] },
        { urlDefault: "https://img.example/1.jpg" },
      ],
      tagList: [{ name: "效率" }, { name: "工具" }, { name: "效率" }],
      interactInfo: {
        likedCount: "1.2万",
        collectedCount: "20",
        commentCount: "",
        shareCount: "999+",
      },
    }, "6a2b79340000000008030913");

    expect(detail).toEqual({
      id: "6a2b79340000000008030913",
      title: "做 TS Agent",
      type: "note",
      url: "https://www.xiaohongshu.com/explore/6a2b79340000000008030913",
      author: { id: "user-1", name: "作者" },
      cover: "https://img.example/1.jpg",
      publishedAt: new Date(1_700_000_000_000).toISOString(),
      description: "正文内容",
      images: ["https://img.example/1.jpg", "https://img.example/2.jpg"],
      tags: ["效率", "工具"],
      stats: { likes: 12_000, collections: 20, shares: 999 },
      ipLocation: "上海",
    });
  });

  it("omits empty detail fields and falls back to the note id for time", () => {
    expect(mapDetail({
      noteId: "6a2b79340000000008030913",
      title: "无正文",
      type: "video",
      desc: "",
      imageList: [],
      tagList: [],
      interactInfo: { likedCount: "", collectedCount: "" },
    }, "6a2b79340000000008030913")).toEqual({
      id: "6a2b79340000000008030913",
      title: "无正文",
      type: "video",
      url: "https://www.xiaohongshu.com/explore/6a2b79340000000008030913",
      publishedAt: "2026-06-12T03:12:52.000Z",
    });

    expect(mapDetail(null, "note-1")).toBeUndefined();
  });

  it("parses platform count formats", () => {
    expect(parseCount("103")).toBe(103);
    expect(parseCount("1.2万")).toBe(12_000);
    expect(parseCount("3.5w")).toBe(35_000);
    expect(parseCount("2千")).toBe(2_000);
    expect(parseCount("999+")).toBe(999);
    expect(parseCount(18)).toBe(18);
    expect(parseCount("赞")).toBeUndefined();
    expect(parseCount("")).toBeUndefined();
    expect(parseCount(undefined)).toBeUndefined();
  });

  it("builds a token-free URL and encodes token values", () => {
    expect(noteUrl("note-1")).toBe("https://www.xiaohongshu.com/explore/note-1");
    expect(noteUrl("a b", "t&k")).toBe(
      "https://www.xiaohongshu.com/explore/a%20b?xsec_token=t%26k&xsec_source=pc_search",
    );
  });

  it("parses successful, empty, and failed search responses", () => {
    expect(parseSearchResponse({
      code: 0,
      success: true,
      data: { items: [camelFeed], has_more: true },
    })).toEqual({ kind: "ok", items: [camelFeed] });

    expect(parseSearchResponse({
      code: 0,
      success: true,
      data: { has_more: false },
    })).toEqual({ kind: "empty" });

    expect(parseSearchResponse({
      code: 0,
      success: true,
      data: { has_more: true },
    }).kind).toBe("error");

    expect(parseSearchResponse({
      code: -1,
      success: false,
    }).kind).toBe("error");

    expect(parseSearchResponse("not-json").kind).toBe("error");
  });

  it("classifies only the known blocked paths", () => {
    expect(classifyBlockedPath("/website-login/captcha")).toBe("verification");
    expect(classifyBlockedPath("/website-login/error")).toBe("verification");
    expect(classifyBlockedPath("/website-login/captcha/confirm")).toBe("verification");
    expect(classifyBlockedPath("/website-login")).toBe("login");
    expect(classifyBlockedPath("/website-login/verify")).toBe("login");
    expect(classifyBlockedPath("/website-loginX")).toBeUndefined();
    expect(classifyBlockedPath("/WEBSITE-LOGIN/CAPTCHA")).toBeUndefined();
    expect(classifyBlockedPath("/search_result")).toBeUndefined();
  });
});

it("reads playable video tracks and ignores non-web URLs", () => {
  const video = { media: { stream: { h264: [
    { masterUrl: "blob:local" }, { master_url: "//media.example/movie.mp4", width: 720, height: 1280 },
  ] } } };
  expect(mapDetail({ type: "video", video }, "1")).toMatchObject({
    videoUrl: "https://media.example/movie.mp4", videoWidth: 720, videoHeight: 1280,
  });
});

it("keeps comment identity, publication time and zero likes", () => {
  expect(mapComments([null, {}, {
    id: "c", content: "正文", create_time: 1700000000000, ip_location: "浙江", like_count: "0",
    user_info: { user_id: "a", nickname: "用户", image: "//img.example/a" },
  }])).toEqual([{
    id: "c", content: "正文", publishedAt: "2023-11-14T22:13:20.000Z", ipLocation: "浙江", likes: 0,
    authorId: "a", author: "用户", avatarUrl: "https://img.example/a",
  }]);
});

it("maps reply avatars and skips unusable avatar placeholders", () => {
  expect(mapComments([{ content: "主评论", user_info: { image: "", avatar_url: "//img.example/a" },
    sub_comments: [{ content: "回复", user_info: { avatar: "//img.example/b" } }],
  }])).toEqual([{ content: "主评论", avatarUrl: "https://img.example/a",
    replies: [{ content: "回复", avatarUrl: "https://img.example/b" }],
  }]);
});

it("reads serialized mediaV2 and falls back to the MP4 backup URL", () => {
  const mediaV2 = JSON.stringify({ stream: { h264: [{ masterUrl: "", backupUrls: ["https://example.com/movie.mp4"] }] } });
  expect(mapDetail({ type: "video", video: { mediaV2 } }, "1")?.videoUrl).toBe("https://example.com/movie.mp4");
});

it("selects AVC by codec when stream group names change", () => {
  const stream = {
    EF6: [{ videoCodec: "hevc", masterUrl: "https://example.com/hevc" }],
    EF4: [{ videoCodec: "avc1", masterUrl: "https://example.com/avc" }],
  };
  expect(mapDetail({ type: "video", video: { media: { stream } } }, "v")?.videoUrl).toBe("https://example.com/avc");
});

it("prefers the compatible EF4 stream even when EF5 comes first", () => {
  const stream = {
    EF5: [{ videoCodec: "EF5", masterUrl: "https://example.com/unsupported.mp4" }],
    EF4: [{ videoCodec: "EF4", masterUrl: "https://example.com/compatible.mp4" }],
  };
  expect(mapDetail({ type: "video", video: { media: { stream } } }, "v")?.videoUrl)
    .toBe("https://example.com/compatible.mp4");
});
