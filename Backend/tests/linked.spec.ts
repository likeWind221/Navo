import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { tmpdir } from "node:os";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import type { LanguageModelV3, LanguageModelV3StreamPart } from "@ai-sdk/provider";
import { Mastra } from "@mastra/core";
import { InMemoryStore } from "@mastra/core/storage";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import { createAssistant } from "../mastra/agents/agent.js";
import { createCloud } from "../mastra/cloud.js";
import { createHostIdentity } from "../mastra/identity.js";
import { availableTools, type ToolSpec } from "../mastra/tools/available.js";

const demo: ToolSpec = {
  id: "demoKnowledge", description: "Read the synthetic fixture", input: z.object({ query: z.string() }),
  requires: { scope: "identity:read", enabled: () => true, allowModel: () => true },
  execute: (body, signal, runtime) => runtime.post("/navo/v1/demo/search", body, signal),
};

test("guest, source, scope, consent and execution-time checks", async () => {
  const userId = crypto.randomUUID();
  const host = createHostIdentity(async () => ({ userId, seconds: 300, scopes: ["identity:read"] }));
  let online = true;
  const source = { list: async () => online ? [{ id: "xhs", status: "authorized" as const, name: "Demo", capabilities: [] }] : [] };
  const local = { ...demo, id: "local", requires: { source: "xhs" }, execute: async () => 1 };
  const signal = new AbortController().signal;
  const tools = () => availableTools(signal, source, [local, demo], host);
  await host.sync({ action: "guest", owner: null });
  const guest = await tools();
  expect(Object.keys(guest)).toEqual(["local"]);
  online = false;
  await expect(guest.local.execute!({query:"test"}, {} as never)).rejects.toThrow();
  const { challenge } = await host.sync({action: "prepare"});
  const reply = await host.sync({ action: "confirm", challenge: challenge!, code: "", replace: false });
  if (!("chatKey" in reply)) throw new Error("Missing chat access");
  expect(host.resource(reply.chatKey)).toBe("account:" + userId);
  expect(host.resource()).toBeNull();
  expect(Object.keys(await tools())).toEqual(["demoKnowledge"]);
  for (const override of [{scope: "knowledge:read"}, { enabled: () => false }, {allowModel: () => false}]) {
    const requires = { scope: "identity:read", enabled: () => true, allowModel: () => true, ...override };
    expect(Object.keys(await availableTools(signal, source, [{...demo, requires}], host))).toEqual([]);
  }
  online = true;
  expect(Object.keys(await tools())).toHaveLength(2);
  await host.sync({action: "offline", owner: userId});
  expect(Object.keys(await tools())).toEqual(["local"]);
  await host.sync({action: "logout", owner: userId});
  expect(host.resource(reply.chatKey)).toBeNull();
});

test("Mastra only receives allowed tools, including after logout", async () => {
  const owner = crypto.randomUUID();
  const host = createHostIdentity(async () => ({ userId: owner, seconds: 300, scopes: ["identity:read"] }));
  const seen: string[][] = [];
  const agent = registeredAssistant(mockModel(async ({ tools }) => {
    seen.push((tools ?? []).map(item => item.name).sort());
    return streamParts(...textParts("ready"), finish("stop"));
  }));
  let connected = false;
  let consent = true;
  const local = { ...demo, id: "local", requires: {source: "xhs"} };
  const remote = { ...demo, requires: {scope: "identity:read", enabled: () => true, allowModel: () => consent} };
  const sources = {list: async () => connected ? [{id:"xhs",name:"demo",status:"authorized" as const,capabilities:[]}] : []};
  async function check(expected: string[]) {
    const tools = await availableTools(new AbortController().signal, sources, [local, remote], host);
    const run = await agent.stream("ready", {toolsets:{navo:tools}});
    await Array.fromAsync(run.fullStream);
    expect(seen.at(-1)).toEqual(["normalize", ...expected].sort());
  }
  await host.sync({action:"guest",owner:null});
  await check([]);
  connected = true;
  await check(["local"]);
  const {challenge} = await host.sync({action:"prepare"});
  await host.sync({action:"confirm",challenge:challenge!,code:"",replace:false});
  await check(["local","demoKnowledge"]);
  connected = false;
  await check(["demoKnowledge"]);
  consent = false;
  await check([]);
  consent = true;
  await host.sync({action:"offline",owner});
  await check([]);
  await host.sync({action:"logout",owner});
  await check([]);
});

test.skipIf(process.env.NAVO_TEST_HOST !== "1")("Mastra to FastAPI with two real Core sessions", async () => {
  const dir = mkdtempSync(join(tmpdir(), "navo-link-"));
  const child = spawn(process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python",
    ["tests/host_fixture.py"], { cwd: "../Cloud", env: {...process.env, PYTHONPATH: "."}, windowsHide: true });
  const exit = once(child, "close");
  const lines = createInterface({ input: child.stdout });
  try {
    const line = await Promise.race([once(lines, "line"), exit.then(() => { throw new Error("Fixture failed"); })]);
    const { port, users } = JSON.parse(line[0]);
    const origin = "http://127.0.0.1:" + port;
    vi.stubEnv("NAVO_CLOUD_URL", origin);
    vi.stubEnv("NAVO_MODEL_MASTER_KEY", randomBytes(32).toString("hex"));
    const received = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const cloud = createCloud(join(dir, "test.enc"), async (url, options) => {
      const response = await fetch(url, options);
      if (options?.body === JSON.stringify({query:"slow"})) {
        const buffered = await response.json();
        received.resolve();
        await release.promise;
        return Response.json(buffered);
      }
      return response;
    });
    const host = createHostIdentity(cloud.exchange, cloud);
    async function login(index: number) {
      const { challenge } = await host.sync({action:"prepare"});
      const { userId, cookie } = users[index];
      const result = await fetch(origin + "/navo/v1/account/link", {
        method:"POST", headers:{rid:"session", Cookie:"sAccessToken="+cookie, "Content-Type":"application/json"},
        body: JSON.stringify({userId, challenge}),
      });
      expect(result.status).toBe(200);
      const { code } = z.object({ code: z.string() }).parse(await result.json());
      return host.sync({ action:"confirm", challenge:challenge!, code, replace:true });
    }
    const first = await login(0);
    if (!("chatKey" in first)) throw new Error("Missing chat access");
    const signal = new AbortController().signal;
    const tools = await availableTools(signal, undefined, [demo], host);
    let calls = 0;
    const assistant = registeredAssistant(mockModel(async ({prompt, tools}) => {
      if (++calls === 1) {
        expect(tools?.map(t => t.name)).toContain("demoKnowledge");
        return streamParts({type:"tool-call",toolCallId:"one", toolName:"demoKnowledge",
          input: JSON.stringify({query:"sample"})}, finish("tool-calls"));
      }
      expect(JSON.stringify(prompt)).toContain("Alice-demo");
      expect(JSON.stringify(prompt)).toContain("fixture-1");
      return streamParts(...textParts("Alice-demo [fixture-1]"), finish("stop"));
    }));
    const run = await assistant.stream("Read the demo", {toolsets:{navo:tools}, maxSteps:2});
    await Array.fromAsync(run.fullStream);
    expect(await run.text).toBe("Alice-demo [fixture-1]");
    expect(await host.post("/navo/v1/demo/search", {query:"empty"})).toEqual([]);
    const old = host.post("/navo/v1/demo/search", {query:"slow"});
    await Promise.race([received.promise, old.then(() => { throw new Error("Missing response barrier"); })]);
    try { await login(1); } finally { release.resolve(); }
    await expect(old).rejects.toMatchObject({name:"AbortError"});
    expect(host.resource(first.chatKey)).toBeNull();
    await expect(tools.demoKnowledge.execute!({query:"sample"}, {} as never)).rejects.toThrow();
    expect(await host.post("/navo/v1/demo/search", {})).toEqual([{title:"Bob-demo",ref:"fixture-1"}]);
    await host.sync({action:"logout",owner:users[1].userId});
    expect(Object.keys(await availableTools(signal, undefined, [demo], host))).toEqual([]);
  } finally {
    child.stdin.end();
    await exit;
    vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
}, 90000);

function registeredAssistant(model: LanguageModelV3) {
  const mastra = new Mastra({ agents: { assistant: createAssistant(model) }, storage: new InMemoryStore() });
  return mastra.getAgent("assistant");
}

function mockModel(doStream: LanguageModelV3["doStream"]): LanguageModelV3 {
  return {
    specificationVersion: "v3",
    provider: "test",
    modelId: "assistant-test",
    supportedUrls: {},
    doStream,
    async doGenerate() {
      throw new Error("Expected streaming.");
    },
  };
}

function streamParts(...parts: LanguageModelV3StreamPart[]) {
  return {
    stream: new ReadableStream<LanguageModelV3StreamPart>({
      start(stream) {
        for (const part of parts) stream.enqueue(part);
        stream.close();
      },
    }),
  };
}

function textParts(...deltas: string[]): LanguageModelV3StreamPart[] {
  return [
    { type: "text-start", id: "answer" },
    ...deltas.map((delta) => ({ type: "text-delta" as const, id: "answer", delta })),
    { type: "text-end", id: "answer" },
  ];
}

function finish(unified: "stop" | "tool-calls"): LanguageModelV3StreamPart {
  return {
    type: "finish",
    finishReason: { unified, raw: unified },
    usage: {
      inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
      outputTokens: { total: 1, text: 1, reasoning: undefined },
    },
  };
}
