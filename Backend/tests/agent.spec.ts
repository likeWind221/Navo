import { createSources } from "../sources/index.js";
import { chatTurns } from "../chat/turn.js";
import { sourceTools } from "../mastra/tools/sources.js";
import type { LanguageModelV3, LanguageModelV3StreamPart } from "@ai-sdk/provider";
import { Mastra } from "@mastra/core";
import { InMemoryStore } from "@mastra/core/storage";
import { describe, expect, it } from "vitest";
import { createAssistant } from "../mastra/agents/agent.js";

describe("Navo Assistant", () => {
  it("uses the current turn's search and fetch tools without exposing signed links", async () => {
    const note = { id: "p1", title: "实住", type: "note" as const, url: "https://example.org/p1?xsec_token=secret" };
    const ids = Array.from({ length: 12 }, (_, index) => "p" + (index + 1));
    const calls: string[] = [];
    const sources = createSources([{
      id: "xiaohongshu",
      describe: async () => ({ id: "xiaohongshu", name: "小红书", capabilities: ["search", "detail"], status: "authorized" }),
      feed: async () => [],
      search: async keyword => {
        calls.push(keyword);
        return ids.map(id => ({ ...note, id }));
      },
      detail: async (id, token) => {
        calls.push(id + ":" + token);
        return { ...note, id, description: "周六480元" + id };
      },
    }]);
    const prompts: string[] = [];
    const assistant = registeredAssistant(mockModel(async ({ prompt }) => {
      prompts.push(JSON.stringify(prompt));
      if (prompts.length > 3) return streamParts(...textParts("推荐实住帖[[po", "st:P8]]还有[[post:P12]]"), finish("stop"));
      const searching = prompts.length === 1;
      const batch = prompts.length === 2 ? ["unknown", "p1", ...ids.slice(0, 8)] : ids.slice(7);
      return streamParts({
        type: "tool-call", toolCallId: "call" + prompts.length, toolName: searching ? "search" : "fetch",
        input: JSON.stringify(searching ? { source: "all", keyword: "杭州" } : { source: "all", ids: batch }),
      }, finish("tool-calls"));
    }));
    const signal = new AbortController().signal;
    const tools = sourceTools(sources, "xiaohongshu", signal);
    expect((await tools.search.inputSchema?.["~standard"].validate({ source: "all", keyword: "杭州" }))?.issues).toBeDefined();
    expect((await tools.fetch.inputSchema?.["~standard"].validate({ source: "other", ids }))?.issues).toBeDefined();
    const response = chatTurns("local", undefined, sources).send(assistant, "thread", "turn", "找民宿", signal, undefined, "all");
    const events = await response.text();
    expect(calls).toEqual(["杭州", ...ids.slice(0, 10).map(id => id + ":secret")]);
    expect(prompts[2]).toContain("周六480元p8");
    expect(prompts[2]).toContain("unknown_candidate");
    expect(prompts[3]).toContain("周六480元p10");
    expect(prompts[3]).toContain("fetch_budget_exhausted");
    expect(events).toContain("推荐实住帖");
    expect(events.match(/event: post/g)).toHaveLength(2);
    expect(events).toContain('"status":"completed"');
    expect(events + prompts.join("")).not.toContain("secret");
  });

  it("passes the tool result back to the model and streams its answer", async () => {
    const input = { keyword: "  Mastra   Agent  " };
    const received: unknown[] = [];
    const model = mockModel(async ({ prompt }) => {
      received.push(prompt);
      if (received.length === 1) {
        return streamParts({
          type: "tool-call",
          toolCallId: "normalize-1",
          toolName: "normalize",
          input: JSON.stringify(input),
        }, finish("tool-calls"));
      }

      const toolMessage = prompt.find(({ role }) => role === "tool");
      expect(toolMessage?.content).toContainEqual(expect.objectContaining({
        type: "tool-result",
        toolCallId: "normalize-1",
        output: { type: "json", value: { keyword: "Mastra Agent" } },
      }));
      return streamParts(...textParts("Mastra", " Agent"), finish("stop"));
    });

    const assistant = registeredAssistant(model);
    const run = await assistant.stream("Normalize my Discover search keyword.", { maxSteps: 2 });
    const events = await Array.fromAsync(run.fullStream);

    expect(received).toHaveLength(2);
    const visible = events.filter(({ type }) =>
      type === "tool-call" || type === "tool-result" || type === "text-delta" || type === "finish");
    expect(visible.map(({ type }) => type)).toEqual([
      "tool-call", "tool-result", "text-delta", "text-delta", "finish",
    ]);
    expect(await run.text).toBe("Mastra Agent");
  });

  it("keeps streamed text and reports a model failure", async () => {
    const model = mockModel(async () => streamParts(...textParts("Partial"), {
      type: "error",
      error: new Error("Model failed"),
    }));
    const assistant = registeredAssistant(model);
    const run = await assistant.stream("Say hello.");
    const events = await Array.fromAsync(run.fullStream);

    expect(events).toContainEqual(expect.objectContaining({
      type: "text-delta",
      payload: expect.objectContaining({ text: "Partial" }),
    }));
    expect(events).toContainEqual(expect.objectContaining({
      type: "error",
      payload: expect.objectContaining({ error: new Error("Model failed") }),
    }));
    expect(await run.finishReason).not.toBe("stop");
  });

  it("forwards cancellation to the active model and ends the run", async () => {
    const controller = new AbortController();
    let signal: AbortSignal | undefined;
    let calls = 0;
    const model = mockModel(async ({ abortSignal }) => {
      calls++;
      signal = abortSignal;
      return {
        stream: new ReadableStream<LanguageModelV3StreamPart>({
          start(stream) {
            abortSignal?.addEventListener("abort", () => stream.close(), { once: true });
            for (const part of textParts("Partial")) stream.enqueue(part);
          },
        }),
      };
    });

    const assistant = registeredAssistant(model);
    const run = await assistant.stream("Say hello.", { abortSignal: controller.signal });
    const types = [];
    for await (const event of run.fullStream) {
      types.push(event.type);
      if (event.type === "text-delta") controller.abort();
    }

    expect(types).toContain("abort");
    expect(types).not.toContain("tool-call");
    expect(signal?.aborted).toBe(true);
    expect(calls).toBe(1);
  });
});

function registeredAssistant(model: LanguageModelV3) {
  const mastra = new Mastra({ agents: { assistant: createAssistant(model) }, storage: new InMemoryStore() });
  return mastra.getAgent("assistant");
}

function mockModel(doStream: LanguageModelV3["doStream"]): LanguageModelV3 {
  return {
    specificationVersion: "v3",
    provider: "test",
    modelId: "assistant-test",
    supportedUrls: {},
    doStream,
    async doGenerate() {
      throw new Error("Expected streaming.");
    },
  };
}

function streamParts(...parts: LanguageModelV3StreamPart[]) {
  return {
    stream: new ReadableStream<LanguageModelV3StreamPart>({
      start(stream) {
        for (const part of parts) stream.enqueue(part);
        stream.close();
      },
    }),
  };
}

function textParts(...deltas: string[]): LanguageModelV3StreamPart[] {
  return [
    { type: "text-start", id: "answer" },
    ...deltas.map((delta) => ({ type: "text-delta" as const, id: "answer", delta })),
    { type: "text-end", id: "answer" },
  ];
}

function finish(unified: "stop" | "tool-calls"): LanguageModelV3StreamPart {
  return {
    type: "finish",
    finishReason: { unified, raw: unified },
    usage: {
      inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
      outputTokens: { total: 1, text: 1, reasoning: undefined },
    },
  };
}
