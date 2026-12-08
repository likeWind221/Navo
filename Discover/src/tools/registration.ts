import type { Context } from "../lifecycle.js";

import type { ToolDefinition } from "./types.js";

export function defineToolPlugin(
  create: (ctx: Context) => ToolDefinition,
) {
  return function registerTool(ctx: Context): () => Promise<void> {
    return ctx.own(ctx.tools.register(create(ctx)));
  };
}
