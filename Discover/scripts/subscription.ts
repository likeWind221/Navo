import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { createInterface } from "node:readline";

import { HttpClient, jsonBody } from "../shared/http/client.js";
import type { AgentTurnInput } from "../shared/http/agent.js";
import type { AgentTurnV2Event } from "../shared/http/content.js";
import { ChatGPTAuth } from "../src/Agent/auth/chatgpt.js";
import { ChatGPTStore } from "../src/Agent/auth/chatgpt/store.js";
import { ChatGPTTokens } from "../src/Agent/auth/chatgpt/token.js";
import {
  createAcceptanceEnvironment,
  REAL_ACCEPTANCE_MODEL,
  resolveAcceptanceHostConfig,
} from "./acceptance.js";

async function main(): Promise<void> {
  const config = resolveAcceptanceHostConfig({ ...process.env, LLM_PROVIDER: "openai" });
  assert(config.provider === "openai");
  const environment = createAcceptanceEnvironment({ ...process.env, LLM_PROVIDER: "openai" });
  const auth = new ChatGPTAuth({
    home: config.adapter.home,
    openBrowser: async () => { throw new Error("Run pnpm chatgpt login first."); },
  });
  assert((await auth.models(config.adapter.accountId)).some(model => model.slug === REAL_ACCEPTANCE_MODEL));
  const sessionId = `subscription-${randomUUID()}`;
  if (!process.argv.includes("--restart")) await withHost(environment, async client => {
    const text = await turn(client, sessionId, "Do not use tools. Return only this exact string without punctuation or additional text:\nNAVO-TEXT-OK");
    assert.equal(answer(text).trim(), "NAVO-TEXT-OK");
    const tool = await turn(client, sessionId,
      "Use only the read tool to read package.json in the current working directory. Then reply exactly: PACKAGE: followed by its name field. Do not use any other tool.");
    assert(tool.some(event => event.type === "content-started" && event.kind === "tool-call" && event.toolName === "read"));
    assert(!tool.some(event => event.type === "content-started" && event.kind === "tool-call" && event.toolName !== "read"));
    assert(tool.some(event => event.type === "tool-result" && event.status === "succeeded"));
    assert.match(answer(tool), /PACKAGE:\s*navo/);
    console.log("PASS: real Host text and read-tool continuation.");

    const controller = new AbortController();
    let published = false;
    const textBlocks = new Set<string>();
    try {
      for await (const event of turnEvents(client, {
        sessionId: `cancel-${randomUUID()}`, requestId: randomUUID(),
        text: "Do not use tools. Write the integers from 1 to 10000, one integer per line.",
      }, controller.signal)) {
        if (event.type === "content-started" && event.kind === "text") {
          textBlocks.add(`${event.messageId}:${event.contentIndex}`);
        }
        if (event.type === "content-delta" && textBlocks.has(`${event.messageId}:${event.contentIndex}`)) {
          published = true; controller.abort();
        }
        if (event.type === "turn-failed") throw new Error(event.failure.code);
      }
      throw new Error("Expected HTTP stream cancellation.");
    } catch (error) {
      assert(published);
      assert(error instanceof Error && error.name === "AbortError");
    }
    const next = await turn(client, `after-cancel-${randomUUID()}`, "Do not use tools. Return only this exact string without punctuation or additional text:\nNAVO-CANCEL-OK");
    assert.equal(answer(next).trim(), "NAVO-CANCEL-OK");
    console.log("PASS: live-stream cancellation and subsequent turn.");
  });

  await withHost(environment, async client => {
    const restarted = await turn(client, `restart-${randomUUID()}`, "Do not use tools. Return only this exact string without punctuation or additional text:\nNAVO-RESTART-OK");
    assert.equal(answer(restarted).trim(), "NAVO-RESTART-OK");
  });
  console.log("PASS: new Host process reuses saved credentials.");

  if (process.argv.includes("--refresh")) {
    await new ChatGPTStore(config.adapter.home).transaction(async state => {
      const account = state.accounts.find(entry => entry.id === (config.adapter.accountId ?? state.activeId));
      assert(account?.credentials);
      account.credentials = await new ChatGPTTokens(fetch).refresh(account, AbortSignal.timeout(30_000));
    });
    await withHost(environment, async client => {
      const refreshed = await turn(client, `refresh-${randomUUID()}`, "Do not use tools. Return only this exact string without punctuation or additional text:\nNAVO-REFRESH-OK");
      assert.equal(answer(refreshed).trim(), "NAVO-REFRESH-OK");
    });
    console.log("PASS: real token rotation and inference in a new Host process.");
  }
}

async function turn(client: HttpClient, sessionId: string, text: string): Promise<AgentTurnV2Event[]> {
  const events: AgentTurnV2Event[] = [];
  for await (const event of turnEvents(client, {
    sessionId, requestId: randomUUID(), text,
  }, AbortSignal.timeout(120_000))) {
    events.push(event);
    if (event.type === "turn-failed") throw new Error(`Real turn failed: ${event.failure.code}: ${event.failure.message}`);
  }
  assert.equal(events.at(-1)?.type, "turn-completed");
  return events;
}

function answer(events: AgentTurnV2Event[]): string {
  const textBlocks = new Map<string, string>();
  let lastMessage = "";
  for (const event of events) {
    if (event.type === "content-started" && event.kind === "text") {
      lastMessage = event.messageId;
      textBlocks.set(`${event.messageId}:${event.contentIndex}`, "");
    }
    if (event.type === "content-delta") {
      const key = `${event.messageId}:${event.contentIndex}`;
      if (textBlocks.has(key)) textBlocks.set(key, textBlocks.get(key)! + event.delta);
    }
  }
  return [...textBlocks].filter(([key]) => key.startsWith(`${lastMessage}:`)).map(([, text]) => text).join("");
}

async function* turnEvents(client: HttpClient, input: AgentTurnInput, signal: AbortSignal) {
  const path = `/sessions/${encodeURIComponent(input.sessionId)}/turns`;
  for await (const event of client.events<AgentTurnV2Event>(path, jsonBody(input, "POST", signal))) yield event.data;
}

async function withHost(
  environment: NodeJS.ProcessEnv,
  use: (client: HttpClient) => Promise<void>,
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const child = spawn(process.execPath, ["--import", "tsx", "src/main.ts"], {
    cwd: process.cwd(), env: { ...environment, NAVO_HTTP_PORT: "0", NAVO_HTTP_TOKEN: token },
    windowsHide: true, stdio: ["ignore", "ignore", "pipe"],
  });
  const exited = once(child, "exit");
  const ready = Promise.withResolvers<string>();
  const lines = createInterface({ input: child.stderr });
  lines.on("line", line => {
    const url = /^\[navo-http\] (http:\/\/127\.0\.0\.1:\d+)$/u.exec(line)?.[1];
    if (url !== undefined) ready.resolve(url);
  });
  child.once("error", ready.reject);
  void exited.then(([code]) => ready.reject(new Error(`HTTP Host exited with code ${code}.`)), ready.reject);
  const timeout = setTimeout(() => ready.reject(new Error("HTTP Host startup timed out.")), 30_000);
  let endpoint: string | undefined;
  try {
    endpoint = await ready.promise;
    const url = endpoint;
    await use(new HttpClient((path, init) => fetch(new URL(String(path), url), {
      ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), Authorization: `Bearer ${token}` },
    })));
  } finally {
    clearTimeout(timeout);
    if (endpoint === undefined) child.kill();
    else {
      const response = await fetch(new URL("/api/v1/local/shutdown", endpoint), {
        method: "POST", headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined);
      if (response?.ok !== true) child.kill();
    }
    const [code] = await exited;
    if (endpoint !== undefined) assert.equal(code, 0);
  }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : "Subscription acceptance failed.");
  process.exitCode = 1;
});
