import { Context } from "../src/lifecycle.js";

import {
  createMessageId,
  createSessionId,
} from "../src/brand/index.js";
import { AgentRuntime } from "../src/Agent/index.js";
import { LLMService } from "../src/llm/index.js";
import { SessionStore } from "../src/session/index.js";
import { ToolService } from "../src/tools/index.js";
import { createAcceptanceAdapter, resolveAcceptanceHostConfig } from "./acceptance.js";

async function main(): Promise<void> {
  const config = resolveAcceptanceHostConfig();
  const ctx = new Context();
  try {
    ctx.sessions = new SessionStore(ctx);
    ctx.llm = new LLMService();
    ctx.tools = new ToolService(ctx);
    ctx.agentRuntime = new AgentRuntime(ctx);
    ctx.llm.registerAdapter(config.provider, createAcceptanceAdapter(config));
    ctx.tools.register({
      name: "echo_for_real_test",
      description: "Returns its text argument unchanged.",
      parameters: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
        additionalProperties: false,
      },
      execute: async (arguments_) => ({ content: String(arguments_.text) }),
    });

    const sessionId = createSessionId("real-agent-step");
    const result = await ctx.agentRuntime.runTurn({
      sessionId,
      userMessage: {
        id: createMessageId("real-agent-user"),
        role: "user",
        content: [{
          type: "text",
          text: "Call echo_for_real_test exactly once with text 'real-loop', then use its result to answer exactly: FINAL: real-loop",
        }],
      },
      model: config.agent.model,
      toolNames: ["echo_for_real_test"],
    });
    if (result.status !== "completed" || result.steps !== 2) {
      throw new Error(`Expected a completed two-Step Turn; received ${JSON.stringify(result)}.`);
    }
    const text = ctx.sessions.getEvents(sessionId).flatMap((event) =>
      event.type === "assistant-message"
        ? event.data.message.content.filter((block) => block.type === "text")
        : [],
    ).at(-1)?.text ?? "";
    if (text.trim() !== "FINAL: real-loop") {
      throw new Error(`Unexpected final answer: ${JSON.stringify(text)}`);
    }
    process.stdout.write("Real two-Step AgentRuntime Turn passed.\n");
  } finally {
    await ctx.close();
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
