import { Context } from "cordis";
import { expect, it } from "vitest";

import { NodeStore } from "../../../src/node/index.js";
import { ProjectStore } from "../../../src/project/store.js";
import { ResourceService } from "../../../src/resource/index.js";
import { IndexSearch } from "../../../src/resource/index/search.js";
import { ResourceRetrieval } from "../../../src/resource/retrieval.js";
import { ResourceToolsPlugin } from "../../../src/tools/builtins/resource/plugin.js";
import { ToolService } from "../../../src/tools/index.js";
import { ProjectWorkspaceStore } from "../../../src/workspace/index.js";
import { memoryStorage } from "../../helpers/storage.js";

it("registers each tool when its dependency is available and unloads owned tools", async () => {
  const ctx = new Context();
  try {
    await memoryStorage(ctx);
    await ctx.plugin(ProjectStore);
    await ctx.plugin(NodeStore);
    await ctx.plugin(ProjectWorkspaceStore);
    await ctx.plugin(ResourceService);
    await ctx.plugin(ToolService);
    const tools = await ctx.plugin(ResourceToolsPlugin);
    const names = () => ctx.tools.schemas().map(tool => tool.name);
    const resourceTools = [
      "register_resource", "list_resources", "fetch_resource",
      "update_resource", "delete_resource", "set_resource_access",
    ];
    expect(names()).toEqual(resourceTools);

    await ctx.plugin(IndexSearch);
    const retrieval = await ctx.plugin(ResourceRetrieval);
    expect(names()).toEqual([...resourceTools, "search_resources"]);

    await retrieval.dispose();
    expect(names()).toEqual(resourceTools);
    await ctx.plugin(ResourceRetrieval);
    expect(names()).toContain("search_resources");

    await tools.dispose();
    expect(names()).toEqual([]);
  } finally {
    await ctx.fiber.dispose();
  }
});
