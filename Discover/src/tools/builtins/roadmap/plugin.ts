import type { Context } from "../../../lifecycle.js";

import { defineToolPlugin } from "../../registration.js";
import { createRoadmapMutationTool } from "./modify.js";
import { reorderNodesTool, setDependencyTool } from "./modify/graph.js";
import { addNodeTool, editNodeTool, removeNodeTool } from "./modify/node.js";
import { ReadNodeTool } from "./read-node.js";
import { ReadRoadmapTool } from "./read.js";
import { CreateRoadmapTool } from "./create-roadmap.js";

const MODIFY_TOOLS = [addNodeTool, editNodeTool, removeNodeTool, setDependencyTool, reorderNodesTool];

const mutationTools = MODIFY_TOOLS.map(spec => defineToolPlugin(ctx => createRoadmapMutationTool(ctx, spec),
));

export function RoadmapToolsPlugin(ctx: Context): void {
  ReadRoadmapTool(ctx);
  ReadNodeTool(ctx);
  CreateRoadmapTool(ctx);
  for (const tool of mutationTools) tool(ctx);
}
