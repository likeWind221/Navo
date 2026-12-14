import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LanguageModelV3, LanguageModelV3StreamPart } from "@ai-sdk/provider";
import { Mastra } from "@mastra/core";
import { expect, it } from "vitest";
import { visibleMessages } from "../chat/history.js";
import { references } from "../chat/references.js";
import { chatTurns } from "../chat/turn.js";
import { createAssistant } from "../mastra/agents/agent.js";
import { Candidates } from "../mastra/tools/sources.js";
import { chatStorage } from "../mastra/storage.js";
import { createSources } from "../sources/index.js";

const note = {
  sourceId: "xiaohongshu", id: "a", title: "实住", type: "note" as const,
  url: "https://example.org/a?xsec_token=secret", cover: "https://example.org/image?xsec_token=secret",
  author: { name: "作者", avatarUrl: "https://example.org/avatar" }, stats: { likes: 8 },
};

it("scopes references by source and turn, keeps enriched fields and rejects mismatched details", () => {
  const candidates = new Candidates();
  expect(candidates.add(note)).toBe("P1");
  expect(candidates.add({ ...note, sourceId: "other" })).toBe("P2");
  expect(candidates.find("all", "a")).toHaveLength(2);
  expect(() => candidates.enrich("P1", { ...note, id: "b" })).toThrow();
  candidates.enrich("P1", {
    ...note, cover: undefined, author: { name: "新作者" }, stats: { likes: undefined, shares: 0 },
  });
  expect(candidates.add(note)).toBe("P1");
  expect(candidates.get("P1")).toMatchObject({
    cover: note.cover, author: { ...note.author, name: "新作者" }, stats: { likes: 8, shares: 0 },
  });
  expect(references(new Candidates())("[[post:P1]]")).toEqual([]);
});

it("resolves every marker split, withholds incomplete references and preserves Markdown links", () => {
  const candidates = new Candidates();
  candidates.add(note);
  const marker = "[[post:P1]]";
  for (let i = 0; i <= marker.length; i++) {
    const read = references(candidates);
    const parts = [...read(marker.slice(0, i)), ...read(marker.slice(i), true)];
    expect(parts).toMatchObject([{ type: "post", entry: { id: "a", url: "https://example.org/a" } }]);
    expect(JSON.stringify(parts)).not.toContain("secret");
  }
  const read = references(candidates);
  const parts = Array.from("[普通](https://example.org)[[post:P99]][[post:bad]][[post:P 1]]尾[[post:P", c => read(c)).flat();
  expect([...parts, ...read("", true)].map(p => "text" in p && p.text).join("")).toBe("[普通](https://example.org)尾");
});

it.each(["complete", "cancel", "disconnect", "second"])("reopens ordered snapshots from LibSQL after %s", async mode => {
  const dir = await mkdtemp(join(tmpdir(), "navo-posts-"));
  const file = join(dir, "chat.db");
  const resourceId = "navo-local";
  const turnId = randomUUID();
  const calls: string[] = [];
  const sources = createSources([{
    id: "xiaohongshu",
    describe: async () => ({ id: "xiaohongshu", name: "小红书", status: "authorized", capabilities: ["search", "detail"] }),
    feed: async () => [],
    search: async () => Array.from({ length: 10 }, (_, i) => ({ ...note, id: String(i + 1) })),
    detail: async id => {
      calls.push(id);
      return { ...note, id, title: "详情 " + id, description: "详情 " + id + "\n正文  内容" + "图".repeat(160), stats: { likes: 12 } };
    },
  }]);
  let storage = chatStorage(file);
  const assistant = () => new Mastra({
    storage, agents: { assistant: createAssistant(model(mode)) }, logger: false,
  }).getAgent("assistant");
  try {
    await storage.init();
    const agent = assistant();
    const memory = (await agent.getMemory())!;
    const { id } = await memory.createThread({ resourceId });
    const turns = chatTurns(resourceId, undefined, sources);
    const stream = turns.send(agent, id, turnId, "推荐", new AbortController().signal, undefined, "all");
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let wire = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const frame = decoder.decode(value);
      wire += frame;
      if (!frame.includes("event: post") || mode === "complete") continue;
      if (mode === "second" && !frame.includes('"id":"9"')) continue;
      if (mode === "cancel") expect(turns.cancel(id, turnId)).toBe(true);
      else {
        await reader.cancel();
        break;
      }
    }
    if (mode === "complete" || mode === "cancel") expect(wire).toContain(mode === "complete" ? '"completed"' : '"cancelled"');
    expect(wire).not.toContain("secret");
    expect(wire).not.toContain("[[post:");
    expect(calls).toEqual(["1", "2", "3", "4"]);
    await memory.settled();
    await storage.close();
    storage = chatStorage(file);
    await storage.init();
    const reopened = (await assistant().getMemory())!;
    const messages = visibleMessages((await reopened.recall({ threadId: id, resourceId })).messages);
    expect(messages.map(m => m.role)).toEqual(["user", "assistant"]);
    expect(messages[0].content.parts).toEqual([{ type: "text", text: "推荐" }]);
    const parts = messages[1].content.parts;
    const cards = parts.filter(p => p.type === "post");
    expect(cards.map(p => p.entry.id)).toEqual(mode === "complete" || mode === "second" ? ["3", "9"] : ["3"]);
    expect(cards[0].entry).toMatchObject({ title: "详情 3", stats: { likes: 12 } });
    expect(cards[0].entry.summary).toBe("正文 内容" + "图".repeat(135));
    expect(cards[1]?.entry.summary).toBeUndefined();
    expect(cards[0].entry).not.toHaveProperty("description");
    expect(JSON.stringify(messages)).not.toContain("secret");
    const sent = wire.trim().split("\n\n").map(frame => {
      const [event, data] = frame.split("\n");
      return { type: event.slice(7), ...JSON.parse(data.slice(6)) };
    }).filter(p => !["start", "end", "status"].includes(p.type));
    expect(parts).toEqual(sent);
    await reopened.settled();
  } finally {
    await sources.close();
    await storage.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 8 });
  }
}, 20000);

function model(mode: string): LanguageModelV3 {
  let step = 0;
  return {
    specificationVersion: "v3", provider: "test", modelId: "test", supportedUrls: {},
    async doGenerate() { throw new Error("Expected stream"); },
    async doStream({ abortSignal }) {
      const current = ++step;
      const search = current === 1;
      const tool = current < 3;
      return { stream: new ReadableStream<LanguageModelV3StreamPart>({
        start(stream) {
          if (tool) stream.enqueue({
            type: "tool-call", toolCallId: String(current), toolName: search ? "search" : "fetch",
            input: JSON.stringify(search ? { source: "all", keyword: "杭州" } : { source: "all", ids: ["1", "2", "3", "4"] }),
          });
          else {
            stream.enqueue({ type: "text-start", id: "t" });
            for (const delta of ["推荐[[po", "st:P3]]"]) stream.enqueue({ type: "text-delta", id: "t", delta });
            if (mode === "second") stream.enqueue({ type: "text-delta", id: "t", delta: "其次[[post:P9]]" });
            if (mode !== "complete") {
              abortSignal?.addEventListener("abort", () => stream.close(), { once: true });
              return;
            }
            stream.enqueue({ type: "text-delta", id: "t", delta: "其次[[post:P9]]结束" });
            stream.enqueue({ type: "text-end", id: "t" });
          }
          stream.enqueue({
            type: "finish", finishReason: { unified: tool ? "tool-calls" : "stop", raw: "test" },
            usage: {
              inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
              outputTokens: { total: 1, text: 1, reasoning: undefined },
            },
          });
          stream.close();
        },
      }) };
    },
  };
}
