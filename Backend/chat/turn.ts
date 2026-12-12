import type { Agent } from "@mastra/core/agent";
import { InvalidChoice, modelFailure, ModelNotConfigured, type modelSettings } from "../models/index.js";
import { ModelKeyStorageError } from "../models/secrets.js";
import { saveTranscript, type ChatPart } from "./history.js";

export type SelectModel = ReturnType<typeof modelSettings>["selection"];

export function chatTurns(resource: string, selectModel?: SelectModel) {
  const active = new Map<string, { turnId: string; controller: AbortController }>();

  return {
    send(agent: Agent, threadId: string, turnId: string, message: string, requestSignal: AbortSignal, choice?: Parameters<SelectModel>[0]) {
      if (active.has(threadId)) return Response.json({ error: "thread_busy" }, { status: 409 });

      let selection: ReturnType<SelectModel> | undefined;
      try {
        selection = selectModel?.(choice);
      } catch (error) {
        if (error instanceof InvalidChoice) return Response.json(modelFailure(error), { status: 400 });
        if (error instanceof ModelNotConfigured) return Response.json(modelFailure(error), { status: 409 });
        if (error instanceof ModelKeyStorageError) return Response.json(modelFailure(error), { status: 500 });
        return Response.json({
          code: "model-storage-failed", message: "无法读取本机模型配置。",
        }, { status: 500 });
      }

      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, requestSignal]);
      active.set(threadId, { turnId, controller });

      const events = runTurn(agent, { resource, threadId, turnId, message, signal }, selection);
      const release = () => {
        if (active.get(threadId)?.controller === controller) active.delete(threadId);
      };
      const body = new ReadableStream<Uint8Array>({
        async pull(stream) {
          try {
            const next = await events.next();
            if (!next.done) stream.enqueue(next.value);
            else {
              release();
              stream.close();
            }
          } catch (error) {
            release();
            stream.error(error);
          }
        },
        async cancel() {
          controller.abort();
          try {
            await events.return(undefined);
          } finally {
            release();
          }
        },
      });

      return new Response(body, {
        headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" },
      });
    },
    cancel(threadId: string, turnId: string) {
      const turn = active.get(threadId);
      if (turn?.turnId !== turnId) return false;
      turn.controller.abort();
      return true;
    },
  };
}

async function* runTurn(
  agent: Agent,
  input: { resource: string; threadId: string; turnId: string; message: string; signal: AbortSignal },
  selection: ReturnType<SelectModel> | undefined,
) {
  const { resource, threadId, turnId, message, signal } = input;
  yield event("start", { threadId, turnId });
  try {
    signal.throwIfAborted();
    const output = await agent.stream({
      id: `${threadId}:${turnId}`,
      role: "user",
      parts: [{ type: "text", text: message }],
    }, {
      abortSignal: signal,
      memory: { resource, thread: threadId },
      maxSteps: 8,
      ...(selection && { ...selection, maxRetries: 0 }),
    });

    const parts: ChatPart[] = [];
    for await (const chunk of output.fullStream) {
      let part: ChatPart;
      switch (chunk.type) {
        case "reasoning-start":
          yield event("status", { status: "thinking" });
          continue;
        case "reasoning-delta":
          if (selection?.model.provider !== "deepseek.chat" || !chunk.payload.text) continue;
          part = { type: "reasoning", text: chunk.payload.text };
          break;
        case "reasoning-end":
          yield event("status", { status: "processing" });
          continue;
        case "text-delta":
          part = { type: "text", text: chunk.payload.text };
          break;
        case "tool-call":
          part = { type: "tool-call", id: chunk.payload.toolCallId, name: chunk.payload.toolName, args: chunk.payload.args };
          break;
        case "tool-result":
          part = { type: "tool-result", id: chunk.payload.toolCallId, name: chunk.payload.toolName, result: chunk.payload.result };
          break;
        case "error":
          throw chunk.payload.error;
        case "abort":
          yield event("end", { status: "cancelled" });
          return;
        default:
          continue;
      }
      const { type, ...data } = part;
      yield event(type, data);
      const last = parts.at(-1);
      if ("text" in part && last?.type === part.type) last.text += part.text;
      else parts.push(part);
    }
    const reason = await output.finishReason;
    if (!signal.aborted && reason === "stop") {
      try {
        await saveTranscript(agent, output.messageList, parts);
      } catch {
        yield event("end", signal.aborted ? { status: "cancelled" } : {
          status: "failed", error: "history_failed", code: "chat-history-failed",
          message: "回复已生成，未能保存完整的对话内容。",
        });
        return;
      }
    }
    if (signal.aborted) yield event("end", { status: "cancelled" });
    else if (reason === "stop") yield event("end", { status: "completed" });
    else yield event("end", {
      status: "failed", error: "incomplete_response", reason,
      code: "model-incomplete-response", message: "模型未完成回复，可以重试。",
    });
  } catch (error) {
    yield event("end", signal.aborted
      ? { status: "cancelled" }
      : { status: "failed", error: "agent_failed", ...modelFailure(error) });
  }
}

const encoder = new TextEncoder();

function event(type: string, payload: unknown) {
  return encoder.encode(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
}
