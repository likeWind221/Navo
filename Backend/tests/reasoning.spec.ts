import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Mastra } from "@mastra/core";
import { InMemoryStore } from "@mastra/core/storage";
import { afterEach, expect, it, vi } from "vitest";
import { visibleMessages } from "../chat/history.js";
import { chatTurns } from "../chat/turn.js";
import { createAssistant } from "../mastra/agents/agent.js";
import { chatStorage } from "../mastra/storage.js";
import { deepseek } from "../models/provider/deepseek.js";

const resourceId = "navo-local";
const selection = () => deepseek.select("offline", "deepseek-v4-pro", "high");
const turns = chatTurns(resourceId, selection);

afterEach(() => { vi.unstubAllGlobals(); });

it("streams DeepSeek deltas, reopens history and returns each reasoning block once with tools", async () => {
  const requests: { tools: unknown[]; messages: { role: string; reasoning_content?: string }[] }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const step = requests.push(JSON.parse(String(init.body)));
    const call = step < 3;
    const frames = [
      frame({ reasoning_content: "block-" }),
      frame({ reasoning_content: String(step) }),
      frame(call ? { tool_calls: [{ index: 0, type: "function", id: "c" + step,
        function: { name: "normalize", arguments: '{"keyword":"demo"}' } }] } : { content: "answer" }),
      frame({}, call ? "tool_calls" : "stop"),
    ];
    return new Response(frames.join("") + "data: [DONE]\n\n", { headers: { "Content-Type": "text/event-stream" } });
  });
  const dir = await mkdtemp(join(tmpdir(), "navo-deepseek-"));
  const file = join(dir, "chat.db");
  let storage = chatStorage(file);
  try {
    await storage.init();
    const agent = assistant(storage);
    const memory = (await agent.getMemory())!;
    const { id } = await memory.createThread({ resourceId });
    const send = (target: typeof agent) => turns.send(target, id, randomUUID(), "demo", new AbortController().signal).text();
    const wire = await send(agent);
    expect(wire).toContain('"status":"completed"');
    expect(wire.match(/event: reasoning\n/g)).toHaveLength(6);
    await memory.settled();
    await storage.close();
    storage = chatStorage(file);
    await storage.init();
    const reopened = assistant(storage);
    const history = (await reopened.getMemory())!;
    const { messages } = await history.recall({ threadId: id, resourceId });
    const parts = visibleMessages(messages)[1].content.parts;
    expect(parts.map(part => "text" in part ? part.text : part.type === "post" ? part.entry.id : part.id)).toEqual([
      "block-1", "c1", "c1", "block-2", "c2", "c2", "block-3", "answer",
    ]);
    expect(await send(reopened)).toContain('"status":"completed"');
    expect(await send(reopened)).toContain('"status":"completed"');
    expect(requests).toHaveLength(5);
    for (const [index, request] of requests.entries()) {
      expect(request.tools.length).toBeGreaterThan(0);
      expect(request.messages.filter(m => m.role === "assistant").map(m => m.reasoning_content))
        .toEqual(Array.from({ length: index }, (_, i) => "block-" + (i + 1)));
    }
    await history.settled();
  } finally {
    await storage.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 8 });
  }
}, 30000);

it("cancels during reasoning and accepts a subsequent reply without reasoning", async () => {
  let pending = true;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const body = pending ? new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(frame({ reasoning_content: "partial" })));
        init.signal?.addEventListener("abort", () => controller.close(), { once: true });
      },
    }) : frame({ content: "ok" }) + frame({}, "stop") + "data: [DONE]\n\n";
    return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
  });
  const agent = assistant(new InMemoryStore());
  const memory = (await agent.getMemory())!;
  const { id } = await memory.createThread({ resourceId });
  const turnId = randomUUID();
  const stream = turns.send(agent, id, turnId, "test", new AbortController().signal);
  let wire = "";
  for await (const bytes of stream.body!) {
    const frame = new TextDecoder().decode(bytes);
    wire += frame;
    if (frame.startsWith("event: reasoning\n")) expect(turns.cancel(id, turnId)).toBe(true);
  }
  expect(wire).toContain('"text":"partial"');
  expect(wire.match(/event: end/g)).toHaveLength(1);
  expect(wire).toContain('"status":"cancelled"');
  const saved = visibleMessages((await memory.recall({ threadId: id, resourceId })).messages);
  expect(saved.at(-1)?.content.parts).toMatchObject([{ type: "reasoning", text: "partial" }]);
  pending = false;
  const next = await turns.send(agent, id, randomUUID(), "next", new AbortController().signal).text();
  expect(next).toContain('"status":"completed"');
  expect(next).not.toContain("event: reasoning");
  expect(next).not.toContain("partial");
}, 20000);

function assistant(storage: ReturnType<typeof chatStorage> | InMemoryStore) {
  const agent = createAssistant(selection().model);
  return new Mastra({ storage, agents: { assistant: agent }, logger: false }).getAgent("assistant");
}

function frame(delta: object, finish_reason: string | null = null) {
  return "data: " + JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] }) + "\n\n";
}
