import { randomUUID } from "node:crypto";
import type { LanguageModelV3, LanguageModelV3StreamPart } from "@ai-sdk/provider";
import { Mastra } from "@mastra/core";
import { InMemoryStore } from "@mastra/core/storage";
import { describe, expect, it } from "vitest";
import { createAssistant } from "../mastra/agents/agent.js";
import { visibleMessages } from "../chat/history.js";
import { chatTurns, type SelectModel } from "../chat/turn.js";
import { ModelNotConfigured } from "../models/index.js";

const resource = "test-user";
const phrase = "Name my project Green Bamboo.";
const question = "What is my project called?";

describe("chat sessions", () => {
  it("selects the active model on each turn while keeping the same thread", async () => {
    let selected: LanguageModelV3 | undefined;
    const app = await session(model(async () => reply("Default")), () => {
      if (!selected) throw new ModelNotConfigured();
      return { model: selected, providerOptions: { deepseek: { thinking: { type: "disabled" } } } };
    });
    const threadId = (await app.memory.createThread({ resourceId: resource })).id;
    const missing = app.send(threadId, question);
    expect(missing.status).toBe(409);
    expect(await missing.json()).toMatchObject({ code: "model-not-configured" });
    selected = model(async () => reply("Flash"));
    expect(await app.send(threadId, question).text()).toContain("Flash");
    selected = model(async () => reply("Pro"));
    expect(await app.send(threadId, question).text()).toContain("Pro");
  });

  it("uses only the selected conversation history", async () => {
    const app = await session(model(async ({ prompt }) => reply(
      prompt.some(({ role, content }) => role === "user" && content.some((part) =>
        part.type === "text" && part.text === phrase)) ? "Green Bamboo" : "Unknown",
    )));
    const thread = await app.memory.createThread({ resourceId: resource });
    expect(await app.send(thread.id, phrase).text()).toContain('"status":"completed"');
    expect(await app.send(thread.id, question).text()).toContain("Green Bamboo");
    const other = await app.memory.createThread({ resourceId: resource });
    const answer = await app.send(other.id, question).text();
    expect(answer).toContain("Unknown");
    expect(answer).not.toContain("Green Bamboo");
    const history = await app.memory.recall({ threadId: thread.id, resourceId: resource });
    expect(history.messages.filter(({ role }) => role === "user")).toHaveLength(2);
  });

  it("rejects concurrent messages and cancels only the matching active turn", async () => {
    let seenSignal: AbortSignal | undefined;
    let modelEntered!: () => void;
    const entered = new Promise<void>((resolve) => { modelEntered = resolve; });
    const app = await session(model(async ({ abortSignal }) => {
      seenSignal = abortSignal;
      modelEntered();
      return reply("Partial", abortSignal);
    }));
    const threadId = (await app.memory.createThread({ resourceId: resource })).id;
    const id = randomUUID();
    const reading = app.send(threadId, question, id).text();
    await entered;
    expect(app.send(threadId, question, id).status).toBe(409);
    expect(app.send(threadId, question).status).toBe(409);
    expect(app.turns.cancel(threadId, randomUUID())).toBe(false);
    expect(app.turns.cancel(threadId, id)).toBe(true);
    expect(await reading).toContain('"status":"cancelled"');
    expect(seenSignal?.aborted).toBe(true);
    expect(app.turns.cancel(threadId, id)).toBe(false);
  });

  it("keeps visible text when the provider fails mid-answer", async () => {
    const app = await session(model(async () => parts(
      { type: "text-start", id: "a" }, { type: "text-delta", id: "a", delta: "already shown" },
      { type: "error", error: new Error("provider failure") },
    )));
    const { id } = await app.memory.createThread({ resourceId: resource });
    const wire = await app.send(id, question).text();
    expect(wire).toContain('"status":"failed"');
    expect(wire.match(/event: end/g)).toHaveLength(1);
    const { messages } = await app.memory.recall({ threadId: id, resourceId: resource });
    expect(visibleMessages(messages).at(-1)?.content.parts).toEqual([{ type: "text", text: "already shown" }]);
  });

  it("emits a terminal error and accepts a retry without duplicating the user message", async () => {
    let attempts = 0;
    const app = await session(model(async () => {
      if (++attempts === 1) return parts({ type: "error", error: new Error("provider failure") });
      return reply("Recovered");
    }));
    const threadId = (await app.memory.createThread({ resourceId: resource })).id;
    const id = randomUUID();
    const failed = await app.send(threadId, question, id).text();
    expect(failed).toContain('"status":"failed"');
    expect(failed).not.toContain("provider failure");
    const recovered = await app.send(threadId, question, id).text();
    expect(recovered).toContain("Recovered");
    expect(recovered).toContain('"status":"completed"');
    const { messages } = await app.memory.recall({ threadId, resourceId: resource });
    expect(messages.filter(({ role }) => role === "user")).toHaveLength(1);
  });
});

async function session(languageModel: LanguageModelV3, selectModel?: SelectModel) {
  const mastra = new Mastra({
    storage: new InMemoryStore(),
    agents: { assistant: createAssistant(languageModel) },
    logger: false,
  });
  const agent = mastra.getAgent("assistant");
  const memory = await agent.getMemory();
  if (!memory) throw new Error("Test requires memory.");
  const turns = chatTurns(resource, selectModel);

  return {
    memory,
    turns,
    send(threadId: string, text: string, turnId = randomUUID()) {
      return turns.send(agent, threadId, turnId, text, new AbortController().signal);
    },
  };
}

function model(doStream: LanguageModelV3["doStream"]): LanguageModelV3 {
  return {
    specificationVersion: "v3",
    provider: "test",
    modelId: "chat-test",
    supportedUrls: {},
    doStream,
    async doGenerate() { throw new Error("Expected streaming."); },
  };
}

function reply(text: string, pendingUntil?: AbortSignal) {
  return {
    stream: new ReadableStream<LanguageModelV3StreamPart>({
      start(stream) {
        stream.enqueue({ type: "text-start", id: "answer" });
        stream.enqueue({ type: "text-delta", id: "answer", delta: text });
        stream.enqueue({ type: "text-end", id: "answer" });
        if (pendingUntil) {
          if (pendingUntil.aborted) stream.close();
          else pendingUntil.addEventListener("abort", () => stream.close(), { once: true });
          return;
        }
        stream.enqueue({
          type: "finish", finishReason: { unified: "stop", raw: "stop" },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
            outputTokens: { total: 1, text: 1, reasoning: undefined },
          },
        });
        stream.close();
      },
    }),
  };
}

function parts(...events: LanguageModelV3StreamPart[]) {
  return { stream: ReadableStream.from(events) };
}
