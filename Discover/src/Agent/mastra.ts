import { Agent } from "@mastra/core/agent";
import { Mastra } from "@mastra/core/mastra";
import { RequestContext } from "@mastra/core/request-context";
import { createTool } from "@mastra/core/tools";
import type { LanguageModelV3, LanguageModelV3StreamPart } from "@ai-sdk/provider";
import { z } from "zod";

import { CORE_AGENT_PROMPT } from "./prompt.js";
import type { ModelCompletion, TurnModelConfig } from "./types.js";

const dispatchId = "navo_tool";

export interface AgentStep {
  readonly response?: ModelCompletion;
  readonly calls: readonly { readonly id: string; readonly run: () => Promise<string> }[];
}

interface AgentCall {
  readonly model: LanguageModelV3;
  readonly executeTool: (index: number) => Promise<string>;
}

export function createAgentStream() {
  const agent = new Agent({
    id: "navo",
    name: "Navo",
    instructions: CORE_AGENT_PROMPT,
    durable: false,
    model: ({ requestContext }) => agentCall(requestContext).model,
    tools: {
      [dispatchId]: createTool({
        id: dispatchId,
        description: "Execute a tool call supplied by the model.",
        inputSchema: z.object({ index: z.number().int().nonnegative() }),
        execute: ({ index }, context) => agentCall(context.requestContext).executeTool(index),
      }),
    },
  });
  const mastra = new Mastra({ agents: { navo: agent }, logger: false });

  return async function streamAgent(
    modelConfig: TurnModelConfig,
    text: string,
    signal: AbortSignal,
    maxSteps: number,
    next: () => Promise<AgentStep>,
    finishStep: () => Promise<void>,
    shouldStop: () => boolean,
  ): Promise<void> {
    let step: AgentStep | undefined;
    let preparing: Promise<AgentStep> | undefined;
    const executing = new Set<Promise<string>>();
    const requestContext = new RequestContext<{ turn: AgentCall }>();
    requestContext.set("turn", {
      model: {
        specificationVersion: "v3",
        provider: modelConfig.provider,
        modelId: modelConfig.model,
        supportedUrls: {},
        async doGenerate() {
          throw new Error("Navo Agent uses streaming.");
        },
        async doStream() {
          preparing = next();
          step = await preparing;
          return { stream: stepStream(step) };
        },
      },
      async executeTool(index) {
        const call = step?.calls[index];
        if (call === undefined) throw new Error("Tool call is outside the active step.");
        const execution = call.run();
        executing.add(execution);
        try {
          return await execution;
        } finally {
          executing.delete(execution);
        }
      },
    });
    try {
      const output = await mastra.getAgent("navo").stream(text, {
        requestContext,
        abortSignal: signal,
        maxSteps,
        stopWhen: shouldStop,
        onStepFinish: finishStep,
      });
      for await (const event of output.fullStream) {
        if (event.type === "error" && !signal.aborted) throw event.payload.error;
      }
    } finally {
      await Promise.allSettled([preparing, ...executing]);
    }
  };
}

function agentCall(context?: RequestContext): AgentCall {
  const turn = context?.get<string, AgentCall>("turn");
  if (turn === undefined) throw new Error("Missing Navo turn context.");
  return turn;
}

function stepStream(step: AgentStep): ReadableStream<LanguageModelV3StreamPart> {
  return new ReadableStream<LanguageModelV3StreamPart>({
    start(controller) {
      controller.enqueue({ type: "stream-start", warnings: [] });
      appendContent(controller, step);
      controller.close();
    },
  });
}

function appendContent(controller: ReadableStreamDefaultController<LanguageModelV3StreamPart>, step: AgentStep): void {
  for (const [index, block] of (step.response?.message.content ?? []).entries()) {
    const id = String(index);
    if (block.type === "reasoning") {
      controller.enqueue({ type: "reasoning-start", id });
      controller.enqueue({ type: "reasoning-delta", id, delta: block.text });
      controller.enqueue({ type: "reasoning-end", id });
    } else if (block.type === "text") {
      controller.enqueue({ type: "text-start", id });
      controller.enqueue({ type: "text-delta", id, delta: block.text });
      controller.enqueue({ type: "text-end", id });
    }
  }
  for (const [index, call] of step.calls.entries()) {
    controller.enqueue({
      type: "tool-call",
      toolCallId: call.id,
      toolName: dispatchId,
      input: JSON.stringify({ index }),
    });
  }
  const usage = step.response?.usage;
  controller.enqueue({
    type: "finish",
    finishReason: { unified: step.calls.length > 0 ? "tool-calls" : "stop", raw: step.response?.finishReason.kind },
    usage: {
      inputTokens: { total: usage?.inputTokens, noCache: undefined, cacheRead: usage?.cacheReadTokens, cacheWrite: usage?.cacheWriteTokens },
      outputTokens: { total: usage?.outputTokens, text: undefined, reasoning: usage?.reasoningTokens },
    },
  });
}
