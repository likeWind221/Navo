import type { Context } from "cordis";

import type { ToolDefinition } from "./types.js";

export function defineToolPlugin(
  label: string,
  dependencies: readonly (keyof Context & string)[],
  create: (ctx: Context) => ToolDefinition,
) {
  return Object.assign(function registerTool(ctx: Context): () => void {
    const dispose = ctx.effect(() => ctx.tools.register(create(ctx)), label);
    return () => { void dispose(); };
  }, { inject: ["tools", ...dependencies] });
}
