import type { Context } from "cordis";

import { defineToolPlugin } from "../../registration.js";
import { createRoadmapMutationTool } from "./modify.js";
import { reorderNodesTool, setDependencyTool } from "./modify/graph.js";
import { addNodeTool, editNodeTool, removeNodeTool } from "./modify/node.js";
import { ReadNodeTool } from "./read-node.js";
import { ReadRoadmapTool } from "./read.js";
import { CreateRoadmapTool } from "./create-roadmap.js";

const MODIFY_TOOLS = [addNodeTool, editNodeTool, removeNodeTool, setDependencyTool, reorderNodesTool];

const mutationTools = MODIFY_TOOLS.map(spec => defineToolPlugin(
  `roadmap.${spec.name}-tool`,
  ["projects", "nodes", "roadmaps"],
  ctx => createRoadmapMutationTool(ctx, spec),
));

export async function RoadmapToolsPlugin(ctx: Context): Promise<void> {
  await ctx.plugin(ReadRoadmapTool);
  await ctx.plugin(ReadNodeTool);
  await ctx.plugin(CreateRoadmapTool);
  for (const tool of mutationTools) await ctx.plugin(tool);
}
