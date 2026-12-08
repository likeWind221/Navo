import type { Context } from "../../../src/lifecycle.js";
import { afterEach, expect } from "vitest";

import { parseSessionContextFollowEvent, parseSessionContextSnapshot, parseSessionHistory } from "../../../shared/http/session/validation.js";
import type { SessionHistoryInputV1 } from "../../../shared/http/session.js";
import { createApp } from "../../../src/app.js";
import type { TurnModelConfig } from "../../../src/Agent/types.js";
import { createGenerateRequest } from "../../../src/Agent/request.js";
import { createMessageId, createSessionId, createStepId, createTurnId } from "../../../src/brand/index.js";
import type { SessionId } from "../../../src/brand/index.js";
import { resolveContextBudget } from "../../../src/context/budget.js";
import { compactSession } from "../../../src/context/compaction/compact.js";
import { createHttpHost } from "../../../src/server.js";
import type { MockLLMEntry } from "../../../src/Agent/adapters/mock.js";
import { MockLLMAdapter } from "../../../src/Agent/adapters/mock.js";
import type { StorageConfig } from "../../../src/storage/index.js";
import { MEMORY_STORAGE } from "../../helpers/storage.js";

const cleanups: Array<() => Promise<void>> = [];
const headers = { authorization: "Bearer session-test" };
const jsonHeaders = { ...headers, "content-type": "application/json" };
export const sessionsPath = "/api/v1/sessions";

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

export const DEFAULT_MODEL: TurnModelConfig = Object.freeze({
  provider: "mock",
  model: "mock",
  contextWindow: 20_000,
  maxTokens: 500,
  autoCompactLimit: 10_000,
});

export interface HostOptions {
  readonly model?: TurnModelConfig;
  readonly agent?: boolean;
  readonly storage?: StorageConfig;
}

export async function host(
  entries: readonly MockLLMEntry[] = [],
  options: HostOptions = {},
) {
  const model = options.model ?? DEFAULT_MODEL;
  const ctx = await createApp({
    storage: options.storage ?? MEMORY_STORAGE,
    node: { session: { model } },
    ...(options.agent === false ? {} : { agent: { model, systemPrompt: "", toolNames: [] } }),
  });
  const adapter = new MockLLMAdapter(entries);
  ctx.llm.registerAdapter("mock", adapter);
  const server = createHttpHost(ctx, {
    agent: { model },
    authenticate: token => token === "session-test" ? "owner" : undefined,
    mayAccessProject: () => false,
  });
  cleanups.push(async () => {
    await server.close();
    await ctx.close();
  });
  let origin: Promise<string> | undefined;
  const client = {
    async context(sessionId: string) {
      const response = await server.inject({ url: `${sessionsPath}/${encodeURIComponent(sessionId)}/context`, headers });
      if (response.statusCode !== 200) throw new ApiError(response.statusCode, response.json());
      return parseSessionContextSnapshot(response.json());
    },
    async history({ sessionId, limit, cursor }: SessionHistoryInputV1) {
      const query = new URLSearchParams({ limit: String(limit) });
      if (cursor !== undefined) query.set("cursor", JSON.stringify(cursor));
      const response = await server.inject({
        url: `${sessionsPath}/${encodeURIComponent(sessionId)}/history?${query}`, headers,
      });
      if (response.statusCode !== 200) throw new ApiError(response.statusCode, response.json());
      return parseSessionHistory(response.json());
    },
    async *follow(sessionId: string, signal: AbortSignal) {
      origin ??= server.listen({ host: "127.0.0.1", port: 0 });
      const response = await fetch(`${await origin}${sessionsPath}/context/events`, {
        method: "POST", headers: { ...jsonHeaders, connection: "close" }, body: JSON.stringify({ sessionId }), signal,
      });
      if (!response.ok) throw new ApiError(response.status, await response.json());
      expect(response.headers.get("content-type")).toContain("text/event-stream");
      for await (const event of eventData(response)) yield parseSessionContextFollowEvent(event);
    },
    async inject(method: "GET" | "POST", url: string, payload?: Record<string, unknown>) {
      return server.inject({
        method, url, headers: payload === undefined ? headers : jsonHeaders,
        ...(payload === undefined ? {} : { payload }),
      });
    },
  };
  return { ctx, client, server, adapter };
}

class ApiError extends Error {
  readonly code: string;
  readonly details: unknown;

  constructor(readonly status: number, body: unknown) {
    expect(body).toMatchObject({ code: expect.any(String), message: expect.any(String) });
    const failure = body as { readonly code: string; readonly message: string; readonly details?: unknown };
    super(failure.message);
    this.code = failure.code;
    this.details = failure.details;
  }
}

async function* eventData(response: Response): AsyncGenerator<unknown> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let partial = "";
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) return;
      partial += decoder.decode(next.value, { stream: true });
      const frames = partial.split("\n\n");
      partial = frames.pop()!;
      for (const frame of frames) {
        const data = frame.split("\n").find(line => line.startsWith("data: "));
        if (data !== undefined) yield JSON.parse(data.slice(6)) as unknown;
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export function appendUser(ctx: Context, sessionId: SessionId, id: string, text: string): number {
  return ctx.sessions.append({
    type: "user-message",
    sessionId,
    data: {
      message: {
        id: createMessageId(id),
        role: "user",
        content: [{ type: "text", text }],
      },
    },
  }).sequence;
}

export function appendAssistant(
  ctx: Context,
  sessionId: SessionId,
  id: string,
  text: string,
): number {
  return ctx.sessions.append({
    type: "assistant-message",
    sessionId,
    data: {
      turnId: createTurnId(`turn-${id}`),
      stepId: createStepId(`step-${id}`),
      message: {
        id: createMessageId(id),
        role: "assistant",
        content: [{ type: "text", text }],
      },
      finishReason: { kind: "stop" },
    },
  }).sequence;
}

export function seedConversation(
  ctx: Context,
  sessionId: SessionId,
  count: number,
  characters: number,
): void {
  for (let index = 0; index < count; index += 1) {
    appendUser(ctx, sessionId, `seed-user-${index}`, "u".repeat(characters));
    if (index < count - 1) {
      appendAssistant(ctx, sessionId, `seed-assistant-${index}`, "a".repeat(characters));
    }
  }
}

export async function compact(ctx: Context, sessionId: SessionId): Promise<void> {
  const context = ctx.sessionContexts.resolve(sessionId);
  const budget = resolveContextBudget(context.model);
  expect(budget.kind).toBe("enabled");
  if (budget.kind !== "enabled") return;
  const signal = new AbortController().signal;
  const request = createGenerateRequest(ctx, {
    sessionId,
    model: context.model,
    systemPrompt: context.systemPrompt,
    toolNames: context.toolNames,
  }, signal);
  const outcome = await compactSession(ctx, {
    sessionId,
    model: context.model,
    request,
    thresholdTokens: budget.thresholdTokens,
    retainTokens: budget.retainTokens,
    trigger: "manual",
    signal,
    cancelSignal: signal,
    maxRetries: 2,
  });
  expect(outcome.kind).toBe("compacted");
}

export function session(id: string): SessionId {
  return createSessionId(id);
}

export function delay(milliseconds = 0): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}
