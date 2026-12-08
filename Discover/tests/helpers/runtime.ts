import { Context } from "../../src/lifecycle.js";

import { createMessageId, createSessionId } from "../../src/brand/index.js";
import { AgentRuntime } from "../../src/Agent/index.js";
import type { RunTurnInput } from "../../src/Agent/types.js";
import { CommandService } from "../../src/command/index.js";
import { MockLLMAdapter } from "../../src/Agent/adapters/mock.js";
import type { ContentBlock, ModelEvent } from "../../src/llm/types.js";
import { LLMService } from "../../src/llm/index.js";
import { SessionStore } from "../../src/session/index.js";
import { ToolService } from "../../src/tools/index.js";
import { TestTools } from "./testtools.js";

const contexts = new Set<Context>();

export interface RuntimeTestkit {
  readonly ctx: Context;
  readonly adapter: MockLLMAdapter;
}

export async function createRuntime(
  entries: ConstructorParameters<typeof MockLLMAdapter>[0],
): Promise<RuntimeTestkit> {
  const ctx = new Context();
  contexts.add(ctx);
  ctx.sessions = new SessionStore(ctx);
  ctx.llm = new LLMService();
  ctx.tools = new ToolService(ctx);
  ctx.own(TestTools(ctx));
  ctx.agentRuntime = new AgentRuntime(ctx);
  ctx.commands = new CommandService(ctx);
  const adapter = new MockLLMAdapter(entries);
  ctx.llm.registerAdapter("mock", adapter);
  return { ctx, adapter };
}

export async function disposeRuntimes(): Promise<void> {
  await Promise.all([...contexts].map((ctx) => ctx.close()));
  contexts.clear();
}

export function turnInput(suffix: string): RunTurnInput {
  return {
    sessionId: createSessionId(`session-${suffix}`),
    userMessage: {
      id: createMessageId(`message-${suffix}`),
      role: "user",
      content: [{ type: "text", text: suffix }],
    },
    model: { provider: "mock", model: "test" },
  };
}

export function modelResponse(
  content: readonly ContentBlock[],
  finish: "stop" | "tool-calls" | "content-filter" | "max-tokens" = "stop",
) {
  return {
    kind: "events" as const,
    events: [
      ...content.flatMap(contentEvents),
      { type: "finished" as const, reason: { kind: finish } },
    ],
  };
}

export function modelError(code: string) {
  return {
    kind: "events" as const,
    events: [{
      type: "finished" as const,
      reason: { kind: "error" as const, failure: { code, message: code } },
    }],
  };
}

function contentEvents(content: ContentBlock, contentIndex: number): readonly ModelEvent[] {
  if (content.type === "text" || content.type === "reasoning") {
    return [
      { type: "content-started", contentIndex, contentType: content.type },
      { type: "content-delta", contentIndex, contentType: content.type, delta: content.text },
      { type: "content-completed", contentIndex, contentType: content.type },
    ];
  }
  return [
    { type: "content-started", contentIndex, contentType: "tool-call",
      toolCallId: content.id },
    { type: "content-delta", contentIndex, contentType: "tool-call",
      toolCallId: content.id, toolNameDelta: content.name, delta: content.arguments },
    { type: "content-completed", contentIndex, contentType: "tool-call" },
  ];
}

export function eventTypes(kit: RuntimeTestkit, suffix: string): string[] {
  return kit.ctx.sessions.getEvents(turnInput(suffix).sessionId)
    .map((event) => event.type);
}

export function assertClosed(kit: RuntimeTestkit, suffix: string): void {
  const types = eventTypes(kit, suffix);
  expectCount(types, "turn-started", 1);
  expectCount(types, "turn-ended", 1);
  expectCount(
    types,
    "step-ended",
    types.filter((type) => type === "step-started").length,
  );
}

function expectCount(types: string[], type: string, expected: number): void {
  const actual = types.filter((candidate) => candidate === type).length;
  if (actual !== expected) {
    throw new Error(`Expected ${expected} '${type}' events but received ${actual}.`);
  }
}
