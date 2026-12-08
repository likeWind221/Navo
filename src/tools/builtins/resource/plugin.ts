import type { Context } from "cordis";

import { defineToolPlugin } from "../../registration.js";
import { createSetResourceAccessTool } from "./access.js";
import { createDeleteResourceTool } from "./delete.js";
import { createFetchResourceTool } from "./fetch.js";
import { createListResourcesTool } from "./list.js";
import { createRegisterResourceTool } from "./register.js";
import { createSearchResourcesTool } from "./search.js";
import { createUpdateResourceTool } from "./update.js";

export async function ResourceToolsPlugin(ctx: Context): Promise<void> {
  for (const tool of tools) await ctx.plugin(tool);
}

const resources = ["projects", "nodes", "resources"] as const;
const tools = [
  defineToolPlugin("resource.register-tool", resources, createRegisterResourceTool),
  defineToolPlugin("resource.list-tool", resources, createListResourcesTool),
  defineToolPlugin("resource.search-tool", ["projects", "nodes", "retrieval"], createSearchResourcesTool),
  defineToolPlugin("resource.fetch-tool", resources, createFetchResourceTool),
  defineToolPlugin("resource.update-tool", resources, createUpdateResourceTool),
  defineToolPlugin("resource.delete-tool", resources, createDeleteResourceTool),
  defineToolPlugin("resource.access-tool", resources, createSetResourceAccessTool),
];
