import { Context } from "../../../src/lifecycle.js";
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

it("registers the resource tools for composed services and unloads them together", async () => {
  const ctx = new Context();
  try {
    await memoryStorage(ctx);
    ctx.projects = new ProjectStore(ctx);
    ctx.nodes = new NodeStore(ctx);
    ctx.projectWorkspaces = new ProjectWorkspaceStore(ctx);
    ctx.resources = new ResourceService(ctx);
    ctx.tools = new ToolService(ctx);
    ctx.indexSearch = new IndexSearch(ctx);
    ctx.retrieval = new ResourceRetrieval(ctx);
    const release = ResourceToolsPlugin(ctx);
    expect(ctx.tools.schemas().map(tool => tool.name)).toEqual([
      "register_resource", "list_resources", "search_resources", "fetch_resource",
      "update_resource", "delete_resource", "set_resource_access",
    ]);
    await release();
    expect(ctx.tools.schemas()).toEqual([]);
  } finally {
    await ctx.close();
  }
});
