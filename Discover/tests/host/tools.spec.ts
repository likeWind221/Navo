import { describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { createToolCallId } from "../../src/brand/index.js";
import { resolveKernelHostConfig } from "../../src/host/config.js";
import { createSessionTurnHandler } from "../../src/host/http/session/turn.js";
import { MockLLMAdapter } from "../../src/llm/adapters/mock.js";

import { createFileEnvironment } from "../../src/tools/builtins/file/path.js";
import { READ_MAILBOX_TOOL_NAME } from "../../src/tools/builtins/mailbox/read.js";
import { SEND_TO_MAIN_TOOL_NAME } from "../../src/tools/builtins/mailbox/send.js";
import { SUBMIT_REVIEW_TOOL_NAME } from "../../src/tools/builtins/project/review.js";
import { READ_NODE_TURN_TOOL_NAME } from "../../src/tools/builtins/project/turnlog.js";
import { SUBMIT_COMPLETION_TOOL_NAME } from "../../src/tools/builtins/node/submit.js";
import { SET_PROJECT_GOAL_TOOL_NAME } from "../../src/tools/builtins/project/goal.js";
import { DELETE_RESOURCE_TOOL_NAME } from "../../src/tools/builtins/resource/delete.js";
import { FETCH_RESOURCE_TOOL_NAME } from "../../src/tools/builtins/resource/fetch.js";
import { REGISTER_RESOURCE_TOOL_NAME } from "../../src/tools/builtins/resource/register.js";
import { UPDATE_RESOURCE_TOOL_NAME } from "../../src/tools/builtins/resource/update.js";
import { SET_RESOURCE_ACCESS_TOOL_NAME } from "../../src/tools/builtins/resource/access.js";
import { ROADMAP_MUTATION_TOOL_NAMES } from "../../src/tools/builtins/roadmap/modify.js";
import { READ_NODE_TOOL_NAME } from "../../src/tools/builtins/roadmap/read-node.js";
import { READ_ROADMAP_TOOL_NAME } from "../../src/tools/builtins/roadmap/read.js";
import { CREATE_ROADMAP_TOOL_NAME } from "../../src/tools/builtins/roadmap/create-roadmap.js";
import { ExaSearchAdapter } from "../../src/tools/builtins/search/adapters/exa.js";
import { modelResponse } from "../helpers/runtime.js";
import { MEMORY_STORAGE } from "../helpers/storage.js";

describe("desktop Host tool availability", () => {
  it.each([
    { search: false, file: false, expected: ["web_fetch", "read", "shell", "edit", "write"] },
    { search: true, file: false, expected: ["web_search", "web_fetch", "read", "shell", "edit", "write"] },
    { search: false, file: true, expected: ["web_fetch", "read", "shell", "edit", "write"] },
    { search: true, file: true, expected: ["web_search", "web_fetch", "read", "shell", "edit", "write"] },
  ])("advertises configured tools to the model: search=$search file=$file", async ({ search, file, expected }) => {
    const config = resolveKernelHostConfig({
      DEEPSEEK_API_KEY: "test-key",
      ...(search ? { EXA_API_KEY: "test-key" } : {}),
      ...(file ? { NAVO_FILE_CWD: process.cwd() } : {}),
    });
    const environment = config.file === undefined
      ? undefined : await createFileEnvironment(config.file.cwd);
    const ctx = await createApp({
      storage: MEMORY_STORAGE,
      node: { session: { model: config.agent.model } },
      tools: {
        ...(config.search === undefined ? {} : { search: { adapter: new ExaSearchAdapter(config.search) } }),
        ...(environment === undefined ? {} : { file: { resolveFileEnvironment: () => environment } }),
      },
    });
    try {
      const registered = ctx.tools.schemas().map(tool => tool.name).sort();
      expect(registered).toEqual([
        "web_search", "web_fetch",
        "read", "shell", "edit", "write",
        READ_ROADMAP_TOOL_NAME, READ_NODE_TOOL_NAME, CREATE_ROADMAP_TOOL_NAME, ...ROADMAP_MUTATION_TOOL_NAMES,
        REGISTER_RESOURCE_TOOL_NAME, "list_resources", "search_resources", FETCH_RESOURCE_TOOL_NAME,
        UPDATE_RESOURCE_TOOL_NAME, DELETE_RESOURCE_TOOL_NAME,
        SET_RESOURCE_ACCESS_TOOL_NAME,
        READ_MAILBOX_TOOL_NAME,
        SUBMIT_REVIEW_TOOL_NAME, READ_NODE_TURN_TOOL_NAME,
        SEND_TO_MAIN_TOOL_NAME,
        SUBMIT_COMPLETION_TOOL_NAME,
        SET_PROJECT_GOAL_TOOL_NAME,
      ].sort());
      const adapter = new MockLLMAdapter([
        modelResponse([{
          type: "tool-call", id: createToolCallId("read-package"), name: "read",
          arguments: JSON.stringify({ path: "package.json", maxLines: 5 }),
        }], "tool-calls"),
        modelResponse([{ type: "text", text: "ready" }]),
      ]);
      ctx.llm.registerAdapter(config.provider, adapter);
      const events = [];
      const handler = createSessionTurnHandler(ctx, config.agent);
      for await (const event of handler({
        sessionId: "tool-audit", requestId: "tool-audit-turn", text: "List available tools",
      }, new AbortController().signal)) events.push(event);
      expect(adapter.requests).toHaveLength(2);
      expect(JSON.stringify(adapter.requests[1]?.messages)).toContain('navo-discover');
      expect(events).toEqual(expect.arrayContaining([
        expect.objectContaining({ type: "tool-result", status: "succeeded", detail: expect.stringContaining('"name": "navo-discover"') }),
      ]));
      expect(adapter.requests[0]?.tools?.map(tool => tool.name).sort()).toEqual([...expected].sort());
      expect(adapter.requests[0]?.tools?.map(tool => tool.name)).not.toContain(READ_ROADMAP_TOOL_NAME);
      expect(adapter.requests[0]?.tools?.map(tool => tool.name)).not.toContain(READ_NODE_TOOL_NAME);
      expect(adapter.requests[0]?.tools?.map(tool => tool.name)).not.toContain(CREATE_ROADMAP_TOOL_NAME);
      for (const name of ROADMAP_MUTATION_TOOL_NAMES) expect(adapter.requests[0]?.tools?.map(tool => tool.name)).not.toContain(name);
      expect(adapter.requests[0]?.tools?.map(tool => tool.name)).not.toEqual(expect.arrayContaining([
        REGISTER_RESOURCE_TOOL_NAME,
        FETCH_RESOURCE_TOOL_NAME,
        UPDATE_RESOURCE_TOOL_NAME,
        DELETE_RESOURCE_TOOL_NAME,
        SET_RESOURCE_ACCESS_TOOL_NAME,
        READ_MAILBOX_TOOL_NAME,
        SEND_TO_MAIN_TOOL_NAME,
        SUBMIT_COMPLETION_TOOL_NAME,
      ]));
      expect(events.at(-1)).toMatchObject({ type: "turn-completed" });
    } finally {
      await ctx.fiber.dispose();
    }
  });
});
