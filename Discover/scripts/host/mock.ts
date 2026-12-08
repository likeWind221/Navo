import { join } from "node:path";

import { createApp } from "../../src/app.js";
import { createToolCallId } from "../../src/brand/index.js";
import { MockLLMAdapter } from "../../src/llm/adapters/mock.js";
import type { JsonObject, ModelEvent } from "../../src/llm/types.js";
import { isDirectExecution } from "../../src/host/main.js";
import type { KernelHostOptions, KernelHttpSurface } from "../../src/host/main.js";
import { startConfiguredHttpHost } from "../../src/host/http/launch.js";

export async function runMockHost(options: KernelHostOptions = {}): Promise<void> {
  const env = options.env ?? process.env;
  const home = env.NAVO_HOME?.trim();
  const mode = env.NAVO_MOCK_LLM_MODE ?? "completed";
  const contextModel = mode === "session-context"
    ? {
        provider: "mock",
        model: "mock",
        contextWindow: 100_000,
        maxTokens: 500,
        autoCompactLimit: 8_000,
      }
    : { provider: "mock", model: "mock" };
  const ctx = await createApp({
    storage: { path: home ? join(home, "navo.db") : ":memory:" },
    node: { session: { model: contextModel } },
    ...(mode === "session-context" ? { agent: { model: contextModel, toolNames: [] } } : {}),
  });
  const unregister = ctx.llm.registerAdapter("mock", createMockLlmAdapter(env));
  const lifetime = Promise.withResolvers<void>();
  const stop = (): void => lifetime.resolve();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  options.signal?.addEventListener("abort", stop, { once: true });
  let http: KernelHttpSurface | undefined;
  try {
    if (options.signal?.aborted) return;
    const agent = { model: contextModel };
    http = await (options.startHttp?.(ctx, agent) ?? startConfiguredHttpHost(ctx, env, agent, stop));
    if (options.signal?.aborted) return;
    process.stderr.write("[mock-kernel-host] ready\n");
    http?.announce?.();
    await lifetime.promise;
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    options.signal?.removeEventListener("abort", stop);
    try {
      await http?.close();
    } finally {
      unregister();
      await ctx.fiber.dispose();
    }
  }
}

if (isDirectExecution(import.meta.url)) void runMockHost().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown Mock Host failure";
  process.stderr.write(`[mock-kernel-host] fatal: ${message}\n`);
  process.exitCode = 1;
});

function createMockLlmAdapter(env: NodeJS.ProcessEnv): MockLLMAdapter {
  const mode = env.NAVO_MOCK_LLM_MODE ?? "completed";
  if (mode === "completed") {
    return new MockLLMAdapter(Array.from({ length: 16 }, () => ({
      kind: "handler" as const,
      handle: () => completedEvents(),
    })));
  }
  if (mode === "session-context") {
    return new MockLLMAdapter(Array.from({ length: 16 }, () => ({
      kind: "handler" as const,
      handle: () => completedEvents(),
    })));
  }
  if (mode === "roadmap") {
    return new MockLLMAdapter([
      { kind: "events", events: createRoadmapEvents() },
      { kind: "handler", handle: () => completedEvents() },
    ]);
  }
  if (mode === "handoff") {
    return new MockLLMAdapter([
      { kind: "events", events: createRoadmapEvents() },
      { kind: "events", events: completedEvents() },
      { kind: "events", events: toolEvents("register_resource", { path: "report.md", name: "Report", description: "Findings", type: "text/markdown" }) },
      { kind: "events", events: toolEvents("send_to_main", { message: "Report ready" }) },
      { kind: "handler", handle: () => completedEvents() },
    ]);
  }
  if (mode === "f18") {
    const pending = { kind: "hang", eventsBeforeHang: completedEvents("F18 run waiting for cancellation").slice(0, 2) } as const;
    return new MockLLMAdapter([
      { kind: "events", events: completedEvents() },
      { kind: "events", events: createRoadmapEvents() },
      { kind: "events", events: completedEvents() },
      { kind: "events", events: toolEvents("register_resource", {
        path: "report.md", name: "F18 report", description: "F18 acceptance deliverable", type: "text/markdown",
      }) },
      { kind: "handler", handle: ({ messages }) => {
        const result = messages.flatMap(message => message.content).findLast(block =>
          block.type === "tool-result" && block.toolCallId === "mock-register_resource");
        const text = result?.type === "tool-result" ? result.content.find(block => block.type === "text")?.text : undefined;
        const resourceId = /^Resource ID: (\S+)$/m.exec(text ?? "")?.[1];
        if (resourceId === undefined) throw new Error("F18 fixture did not register its deliverable.");
        return toolEvents("submit_completion", {
          summary: "F18 report is ready for review",
          resource_ids: [resourceId],
          criteria: [{ criterion_index: 1, satisfied: true, note: "Registered report.md" }],
          remaining: [],
        });
      } },
      pending,
      pending,
    ]);
  }
  if (mode === "hang") {
    return new MockLLMAdapter([{
      kind: "hang",
      eventsBeforeHang: [
        { type: "content-started", contentIndex: 0, contentType: "text" },
        { type: "content-delta", contentIndex: 0, contentType: "text", delta: "mock" },
      ],
    }]);
  }
  if (mode === "failed") {
    return new MockLLMAdapter([{
      kind: "error",
      eventsBeforeError: [
        { type: "content-started", contentIndex: 0, contentType: "text" },
      ],
      error: new Error("Mock LLM failure."),
    }]);
  }
  throw new TypeError("NAVO_MOCK_LLM_MODE is invalid.");
}

function completedEvents(text = "mock"): readonly ModelEvent[] {
  return [
    { type: "content-started", contentIndex: 0, contentType: "text" },
    { type: "content-delta", contentIndex: 0, contentType: "text", delta: text },
    { type: "content-completed", contentIndex: 0, contentType: "text" },
    { type: "finished", reason: { kind: "stop" } },
  ];
}

function createRoadmapEvents(): readonly ModelEvent[] {
  const work = (key: string, dependsOn: readonly string[]) => ({
    key, title: `Step ${key}`, goal: `Finish step ${key}`,
    done_when: [`Step ${key} is reviewed`], required: true, depends_on: dependsOn,
  });
  const args = JSON.stringify({ reason: "Mock plan", nodes: [work("a", []), work("b", ["a"])] });
  const toolCallId = createToolCallId("mock-create-roadmap");
  return [
    { type: "content-started", contentIndex: 0, contentType: "tool-call", toolCallId },
    {
      type: "content-delta", contentIndex: 0, contentType: "tool-call",
      toolCallId, toolNameDelta: "create_roadmap", delta: args,
    },
    { type: "content-completed", contentIndex: 0, contentType: "tool-call" },
    { type: "finished", reason: { kind: "tool-calls" } },
  ];
}

function toolEvents(name: string, args: JsonObject): readonly ModelEvent[] {
  const toolCallId = createToolCallId(`mock-${name}`);
  return [
    { type: "content-started", contentIndex: 0, contentType: "tool-call", toolCallId },
    { type: "content-delta", contentIndex: 0, contentType: "tool-call", toolCallId, toolNameDelta: name, delta: JSON.stringify(args) },
    { type: "content-completed", contentIndex: 0, contentType: "tool-call" },
    { type: "finished", reason: { kind: "tool-calls" } },
  ];
}
