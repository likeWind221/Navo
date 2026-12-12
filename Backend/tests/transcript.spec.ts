import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { LanguageModelV3, LanguageModelV3StreamPart } from "@ai-sdk/provider";
import { Mastra } from "@mastra/core";
import { expect, it } from "vitest";
import { visibleMessages } from "../chat/history.js";
import { chatTurns } from "../chat/turn.js";
import { createAssistant } from "../mastra/agents/agent.js";
import { chatStorage } from "../mastra/storage.js";

it("replays public parts in streaming order after reopening LibSQL", async () => {
  const dir = await mkdtemp(join(tmpdir(), "navo-transcript-"));
  const resourceId = "navo-local";
  const file = join(dir, "chat.db");
  let storage = chatStorage(file);
  try {
    await storage.init();
    const agent = assistant(storage);
    const memory = (await agent.getMemory())!;
    const { id } = await memory.createThread({ resourceId });
    const stream = chatTurns(resourceId).send(agent, id, randomUUID(), "test", new AbortController().signal);
    const wire = await stream.text();
    expect(wire).not.toContain("private");
    expect(wire).toContain('"status":"completed"');
    const events = wire.trim().split("\n\n").map(frame => {
      const [event, data] = frame.split("\n");
      return { type: event.slice(7), ...JSON.parse(data.slice(6)) };
    });
    expect(events.filter(e => e.type === "status").map(e => e.status)).toEqual(["thinking", "processing"]);
    const parts = events.filter(e => !["start", "status", "end"].includes(e.type));
    expect(parts.map(p => p.type)).toEqual(["text", "tool-call", "tool-call", "tool-result", "tool-result", "text"]);
    expect(parts.slice(1, 3).map(p => p.id)).toEqual(["one", "two"]);
    await memory.settled();
    await storage.close();
    storage = chatStorage(file);
    await storage.init();
    const reopened = (await assistant(storage).getMemory())!;
    const history = await reopened.recall({ threadId: id, resourceId });
    const messages = visibleMessages(history.messages);
    expect(messages.map(m => m.role)).toEqual(["user", "assistant"]);
    expect(messages[1].content.parts).toEqual(parts);
    expect(JSON.stringify(messages)).not.toContain("private");
    await reopened.settled();
  } finally {
    await storage.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 8 });
  }
}, 20000);

it("reads legacy text and tool invocations without exposing reasoning or metadata", () => {
  const toolInvocation = { state: "result", toolCallId: "a", toolName: "normalize", args: {}, result: false };
  const messages = visibleMessages([
    { id: "u", role: "user", content: "old" },
    { id: "a", role: "assistant", content: { content: "fallback" } },
    { id: "b", role: "assistant", content: { content: "last", parts: [
      { type: "reasoning", reasoning: "private" },
      { type: "text", text: "first", providerMetadata: "private" },
      { type: "tool-invocation", toolInvocation },
      { type: "step-start" },
      { type: "text", text: "last" },
    ] } },
  ]);
  expect(messages.map(m => m.content.parts)).toEqual([
    [{ type: "text", text: "old" }],
    [{ type: "text", text: "fallback" }],
    [
      { type: "text", text: "first" },
      { type: "tool-call", id: "a", name: "normalize", args: {} },
      { type: "tool-result", id: "a", name: "normalize", result: false },
      { type: "text", text: "last" },
    ],
  ]);
});

function assistant(storage: ReturnType<typeof chatStorage>) {
  let step = 0;
  const model: LanguageModelV3 = {
    specificationVersion: "v3", provider: "test", modelId: "test", supportedUrls: {},
    async doGenerate() { throw new Error("Expected stream"); },
    async doStream() {
      const first = step++ === 0;
      const parts: LanguageModelV3StreamPart[] = [];
      if (first) parts.push(
        { type: "reasoning-start", id: "r" },
        { type: "reasoning-delta", id: "r", delta: "private" },
        { type: "reasoning-end", id: "r" },
      );
      parts.push(
        { type: "text-start", id: "t" },
        { type: "text-delta", id: "t", delta: first ? "before" : "after" },
        { type: "text-end", id: "t" },
      );
      if (first) for (const toolCallId of ["one", "two"]) {
        parts.push({ type: "tool-call", toolCallId, toolName: "normalize", input: JSON.stringify({ keyword: toolCallId }) });
      }
      parts.push({
        type: "finish", finishReason: { unified: first ? "tool-calls" : "stop", raw: "test" },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
          outputTokens: { total: 1, text: 1, reasoning: undefined },
        },
      });
      return { stream: ReadableStream.from(parts) };
    },
  };
  return new Mastra({ storage, agents: { assistant: createAssistant(model) }, logger: false }).getAgent("assistant");
}
