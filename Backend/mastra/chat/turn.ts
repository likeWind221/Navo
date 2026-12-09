import type { Agent } from "@mastra/core/agent";

export function chatTurns(resource: string) {
  const active = new Map<string, { turnId: string; controller: AbortController }>();

  return {
    send(agent: Agent, threadId: string, turnId: string, message: string, requestSignal: AbortSignal) {
      if (active.has(threadId)) return Response.json({ error: "thread_busy" }, { status: 409 });

      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, requestSignal]);
      active.set(threadId, { turnId, controller });

      const events = runTurn(agent, { resource, threadId, turnId, message, signal });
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
    });

    for await (const chunk of output.fullStream) {
      switch (chunk.type) {
        case "text-delta":
          yield event("text", { text: chunk.payload.text });
          break;
        case "tool-call":
          yield event("tool-call", { id: chunk.payload.toolCallId, name: chunk.payload.toolName, args: chunk.payload.args });
          break;
        case "tool-result":
          yield event("tool-result", { id: chunk.payload.toolCallId, name: chunk.payload.toolName, result: chunk.payload.result });
          break;
        case "error":
          throw chunk.payload.error;
        case "abort":
          yield event("end", { status: "cancelled" });
          return;
      }
    }
    const reason = await output.finishReason;
    if (signal.aborted) yield event("end", { status: "cancelled" });
    else if (reason === "stop") yield event("end", { status: "completed" });
    else yield event("end", { status: "failed", error: "incomplete_response", reason });
  } catch {
    yield event("end", signal.aborted
      ? { status: "cancelled" }
      : { status: "failed", error: "agent_failed" });
  }
}

const encoder = new TextEncoder();

function event(type: string, payload: unknown) {
  return encoder.encode(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
}
