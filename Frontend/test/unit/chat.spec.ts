import { expect, test, vi } from "vitest";
import { api } from "../../src/api/api";
import { appendPart, readChatMessages, streamChatTurn, type ChatPart } from "../../src/api/chat";

test("临时状态和公开内容分开传递，取消时结束", async () => {
  const events = [
    ["start", {}], ["status", { status: "thinking" }], ["status", { status: "processing" }],
    ["reasoning", { text: "片段 A" }], ["text", { text: "部分回复" }], ["end", { status: "cancelled" }],
  ];
  const body = events.map(([type, data]) => "event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n").join("");
  const post = vi.spyOn(api, "post").mockResolvedValue({
    data: new Response(body).body, headers: { "content-type": "text/event-stream" },
  });
  const parts = vi.fn();
  const status = vi.fn();
  try {
    const result = await streamChatTurn("t", "u", "问题", { provider: "", model: "", thinking: "" },
      new AbortController().signal, parts, status);
    expect(result).toBe("cancelled");
    expect(status.mock.calls).toEqual([["thinking"], ["processing"]]);
    expect(parts.mock.calls).toEqual([[{ type: "reasoning", text: "片段 A" }], [{ type: "text", text: "部分回复" }]]);
  } finally {
    post.mockRestore();
  }
});

test("只合并相邻同类增量，保留调用和交错返回的原顺序", () => {
  const parts: ChatPart[] = [];
  const events: ChatPart[] = [
    { type: "summary", text: "核对" },
    { type: "summary", text: "价格" },
    { type: "tool-call", id: "1", name: "search", args: {} },
    { type: "tool-call", id: "2", name: "search", args: {} },
    { type: "tool-result", id: "2", result: 2 },
    { type: "text", text: "结果" },
    { type: "tool-result", id: "1", result: 1 },
    { type: "text", text: "已完成" },
  ];
  for (const event of events) appendPart(parts, event);
  expect(parts).toEqual([{ type: "summary", text: "核对价格" }, ...events.slice(2)]);
});

test("历史推荐使用来源条目转换，忽略损坏或未知版本的卡片并保留原顺序", async () => {
  const post = {
    type: "post", version: 1, ref: "P7", capturedAt: "2026-12-13T13:00:00Z",
    entry: {
      id: "1", sourceId: "xiaohongshu", title: "实住", url: "https://example.org/1",
      author: { name: "小七" }, cover: "https://example.org/c", stats: { likes: 0 }, publishedAt: "2026-12-01",
    },
  };
  const parts = [
    { type: "text", text: "前" }, post, { ...post, version: 2 }, { ...post, entry: {} },
    { ...post, entry: { ...post.entry, url: "javascript:void(0)" } }, { type: "text", text: "后" },
  ];
  const get = vi.spyOn(api, "get").mockResolvedValue({ data: { hasMore: false, messages: [
    { id: "a", role: "assistant", content: { parts } },
    { id: "b", role: "user", content: { parts: [post] } },
    { id: "c", role: "assistant", content: { parts: [post], content: "[[post:P1]]" } },
  ] } });
  try {
    const { messages } = await readChatMessages("t", 0, new AbortController().signal);
    expect(messages).toHaveLength(2);
    expect(messages[0]?.parts).toMatchObject([parts[0], { type: "post", ref: "P7", entry: {
      id: "1", sourceId: "xiaohongshu", title: "实住", author: "小七", likes: 0,
      originalUrl: post.entry.url, coverUrl: post.entry.cover, date: "2026-12-01",
    } }, parts.at(-1)]);
    expect(messages[1]?.parts).toEqual([messages[0]?.parts[1]]);
  } finally {
    get.mockRestore();
  }
});
