import type { Context } from "../../../lifecycle.js";

import { defineToolPlugin } from "../../registration.js";
import { createSetResourceAccessTool } from "./access.js";
import { createDeleteResourceTool } from "./delete.js";
import { createFetchResourceTool } from "./fetch.js";
import { createListResourcesTool } from "./list.js";
import { createRegisterResourceTool } from "./register.js";
import { createSearchResourcesTool } from "./search.js";
import { createUpdateResourceTool } from "./update.js";

export function ResourceToolsPlugin(ctx: Context): () => Promise<void> {
  const disposers = tools.map(tool => tool(ctx));
  return async () => { for (const dispose of disposers.reverse()) await dispose(); };
}

const tools = [
  defineToolPlugin(createRegisterResourceTool),
  defineToolPlugin(createListResourcesTool),
  defineToolPlugin(createSearchResourcesTool),
  defineToolPlugin(createFetchResourceTool),
  defineToolPlugin(createUpdateResourceTool),
  defineToolPlugin(createDeleteResourceTool),
  defineToolPlugin(createSetResourceAccessTool),
];
