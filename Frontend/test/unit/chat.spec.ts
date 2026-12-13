import { expect, test, vi } from "vitest";
import { api } from "../../src/api/api";
import { appendPart, streamChatTurn, type ChatPart } from "../../src/api/chat";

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
