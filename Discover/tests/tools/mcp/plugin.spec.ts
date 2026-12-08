import { Context } from "../../../src/lifecycle.js";
import { describe, expect, it } from "vitest";
import { ToolsPlugin } from "../../../src/tools/plugin.js";

describe("MCP tool plugin", () => {
  it("mounts and starts the directory service from trusted configuration", async () => {
    const ctx = new Context();
    await ToolsPlugin(ctx, { mcp: { servers: [] } });
    expect(ctx.mcpDirectory?.getSnapshot()).toEqual({ revision: 1, servers: [], tools: [] });
    await ctx.close();
  });
});
