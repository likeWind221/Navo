import type { Sources } from "../sources/index.js";
import { references } from "./references.js";
import { sourceTools, type ChatSource } from "../mastra/tools/sources.js";
import { availableTools, type ToolSpec } from "../mastra/tools/available.js";
import { hostIdentity } from "../mastra/identity.js";
import type { Agent } from "@mastra/core/agent";
import { InvalidChoice, modelFailure, ModelNotConfigured, type modelSettings } from "../models/index.js";
import { ModelKeyStorageError } from "../models/secrets.js";
import { restoreCandidates, saveTranscript, type ChatPart } from "./history.js";

export type SelectModel = ReturnType<typeof modelSettings>["selection"];

export function chatTurns(resource: string, selectModel?: SelectModel, sources?: Sources, definitions?: readonly ToolSpec[]) {
  const active = new Map<string, { turnId: string; controller: AbortController }>();

  return {
    send(agent: Agent, threadId: string, turnId: string, message: string, requestSignal: AbortSignal, choice?: Parameters<SelectModel>[0], source: ChatSource = "none") {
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
      const signal = AbortSignal.any([controller.signal, requestSignal, hostIdentity.current().signal]);
      active.set(threadId, { turnId, controller });

      const events = runTurn(agent, { resource, threadId, turnId, message, signal }, selection, sources, source, definitions);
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
  sources: Sources | undefined,
  source: ChatSource,
  definitions?: readonly ToolSpec[],
) {
  const { resource, threadId, turnId, message, signal } = input;
  yield event("start", { threadId, turnId });
  try {
    signal.throwIfAborted();
    let history;
    try {
      history = await restoreCandidates(agent, threadId, resource, signal);
    } catch {
      yield event("end", historyFailure(signal));
      return;
    }
    const { candidates, orders } = history;
    const read = references(candidates);
    const available = await availableTools(signal, sources, definitions);
    signal.throwIfAborted();
    const discovery = sources && source !== "none" &&
      (await sources.list().catch(() => [])).some(item => item.status === "authorized" &&
        (source === "auto" || source === "all" || item.id === source))
      ? sourceTools(sources, source, signal, candidates) : undefined;
    signal.throwIfAborted();
    const output = await agent.stream({
      id: `${threadId}:${turnId}`,
      role: "user",
      parts: [{ type: "text", text: message }],
    }, {
      abortSignal: signal,
      toolsets: { navo: available, ...(discovery && { discovery }) },
      memory: { resource, thread: threadId },
      maxSteps: 8,
      ...(orders.length && { system: "最近有卡片的回复按时间从早到晚，每组按展示顺序列出当前有效编号，优先于旧消息中的临时编号：" + JSON.stringify(orders) }),
      ...(selection && { ...selection, maxRetries: 0 }),
    });

    const parts: ChatPart[] = [];
    let pendingId: string | undefined;
    let dirty = false;
    let reason: string | undefined;
    try {
      for await (const chunk of output.fullStream) {
        signal.throwIfAborted();
        let batch: ChatPart[] = [];
        switch (chunk.type) {
          case "reasoning-start":
            yield event("status", { status: "thinking" });
            continue;
          case "reasoning-delta":
            if (selection?.model.provider !== "deepseek.chat" || !chunk.payload.text) continue;
            batch = [{ type: "reasoning", text: chunk.payload.text }];
            break;
          case "reasoning-end":
            yield event("status", { status: "processing" });
            continue;
          case "text-end":
            batch = read("", true);
            break;
          case "text-delta":
            batch = read(chunk.payload.text);
            break;
          case "tool-call":
            batch = [{ type: "tool-call", id: chunk.payload.toolCallId, name: chunk.payload.toolName, args: chunk.payload.args }];
            break;
          case "tool-result":
            batch = [{ type: "tool-result", id: chunk.payload.toolCallId, name: chunk.payload.toolName, result: chunk.payload.result }];
            break;
          case "error":
            throw chunk.payload.error;
          case "abort":
            signal.throwIfAborted();
            throw new Error("Aborted stream");
        }
        for (const part of batch) {
          signal.throwIfAborted();
          const last = parts.at(-1);
          if ("text" in part && last?.type === part.type) last.text += part.text;
          else parts.push(part);
          dirty = true;
          if (part.type === "post" || part.type === "tool-result") {
            try {
              pendingId = await saveTranscript(agent, output.messageList, parts, candidates, true, pendingId);
              dirty = false;
            } catch {
              dirty = false;
              yield event("end", historyFailure(signal));
              return;
            }
          }
          const { type, ...data } = part;
          yield event(type, data);
        }
      }
      reason = await output.finishReason;
      if (!signal.aborted && reason === "stop") {
        try {
          await saveTranscript(agent, output.messageList, parts, candidates, false, pendingId);
          dirty = false;
        } catch {
          dirty = false;
          yield event("end", historyFailure(signal));
          return;
        }
      }
    } finally {
      if (dirty) await saveTranscript(agent, output.messageList, parts, candidates, true, pendingId);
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

function historyFailure(signal: AbortSignal) {
  return signal.aborted ? { status: "cancelled" } : {
    status: "failed", error: "history_failed", code: "chat-history-failed",
    message: "无法读写完整的会话记录。",
  };
}

const encoder = new TextEncoder();

function event(type: string, payload: unknown) {
  return encoder.encode(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
}
