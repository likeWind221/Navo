import type { Context } from "../lifecycle.js";

import type { StepId } from "../brand/index.js";
import type { ToolCallContentBlock } from "../llm/types.js";
import type { Failure } from "../session/types.js";
import type { AgentStep } from "./mastra.js";
import { runtimeFailure, toolResultMessage, unexecutedToolResultMessage } from "./result.js";
import type { StepOutcome } from "./result.js";
import type { ModelCompletion, TurnScope } from "./types.js";

export function prepareResponse(
  ctx: Context,
  turn: TurnScope,
  stepId: StepId,
  response: ModelCompletion,
  update: (outcome: StepOutcome) => void,
): AgentStep {
  const { input, turnId, signal, output } = turn;
  const { sessionId } = input;
  const { sessions, tools } = ctx;
  const { message, finishReason, usage } = response;
  const calls = message.content.filter((block): block is ToolCallContentBlock => block.type === "tool-call");
  sessions.append({
    type: "assistant-message",
    sessionId,
    data: { turnId, stepId, message, finishReason, ...(usage === undefined ? {} : { usage }) },
  });

  const reachedLimit = finishReason.kind === "max-tokens";
  const filtered = finishReason.kind === "content-filter";
  const failure: Failure | undefined = reachedLimit
    ? { code: "max-tokens", message: "Model output reached its token limit." }
    : filtered ? { code: "content-filter", message: "Model output was stopped by a content filter." } : undefined;
  if (failure !== undefined) update({ status: "blocked", stepId, failure, failureSource: "llm" });
  else update({ status: calls.length === 0 ? "completed" : "continue", stepId });

  let endedByTool = false;
  let previous: Promise<string> = Promise.resolve("");
  async function execute(toolCall: ToolCallContentBlock): Promise<string> {
    sessions.append({ type: "tool-call-requested", sessionId, data: { turnId, stepId, toolCall } });
    if (reachedLimit || endedByTool) {
      const rejected = reachedLimit
        ? { code: "max-tokens", message: "Tool call was not executed because the model response reached its output token limit." }
        : { code: "turn-ended", message: "Tool call was not executed because an earlier tool call in this response ended the Turn." };
      sessions.append({
        type: "tool-call-result",
        sessionId,
        data: { turnId, stepId, message: unexecutedToolResultMessage(toolCall.id, rejected.message) },
      });
      await output.rejectTool(toolCall.id, rejected);
      return rejected.message;
    }

    const result = await tools.execute(toolCall, signal, {
      sessionId,
      allowedTools: input.toolNames,
      onStarted: async () => { await output.toolStarted(toolCall.id); },
    });
    sessions.append({ type: "tool-call-result", sessionId, data: { turnId, stepId, message: toolResultMessage(result) } });
    await output.toolResult(result);
    if (result.kind === "failure") {
      sessions.append({
        type: "error",
        sessionId,
        data: { turnId, stepId, toolCallId: toolCall.id, source: "tool", failure: result.failure },
      });
    } else if (result.endsTurn === true) {
      endedByTool = true;
      update({ status: "completed", stepId });
    }
    const text = result.block.content.find(block => block.type === "text");
    return text?.text ?? "";
  }

  return {
    response,
    calls: filtered ? [] : calls.map(toolCall => ({
      id: toolCall.id,
      run: () => {
        previous = previous.then(() => execute(toolCall)).catch(error => {
          update({ status: "failed", stepId, failure: runtimeFailure(error), failureSource: "runtime" });
          throw error;
        });
        return previous;
      },
    })),
  };
}
