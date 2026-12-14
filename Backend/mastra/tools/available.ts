import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { hostIdentity } from "../identity.js";
import type { Sources } from "../../sources/index.js";

type Runtime = Pick<typeof hostIdentity, "current" | "post">;
type Requirement = { source: string } | { scope: string; enabled: () => boolean; allowModel: () => boolean };
export interface ToolSpec {
  id: string;
  description: string;
  requires: Requirement;
  input: z.ZodObject;
  execute(input: Record<string, unknown>, signal: AbortSignal, runtime: Runtime): Promise<unknown>;
}

// Business workspaces register their tools here. Test fixtures are injected only in tests.
export const tools: readonly ToolSpec[] = [];

export async function availableTools(
  signal: AbortSignal, sources?: Pick<Sources, "list">,
  definitions = tools, runtime: Runtime = hostIdentity,
) {
  const snapshot = runtime.current();
  const cancellation = AbortSignal.any([signal, snapshot.signal]);
  const sourceIds = async () => new Set((await sources?.list().catch(() => []) ?? [])
    .filter(source => source.status === "authorized").map(source => source.id));
  const connected = definitions.some(item => "source" in item.requires) ? await sourceIds() : new Set<string>();
  cancellation.throwIfAborted();
  function allowed(rule: Requirement, ids: Set<string>) {
    const current = runtime.current();
    return current.revision === snapshot.revision && !cancellation.aborted &&
      ("source" in rule ? ids.has(rule.source) : current.status === "authenticated" &&
        current.scopes.includes(rule.scope) && rule.enabled() && rule.allowModel());
  }
  return Object.fromEntries(definitions.filter(spec => allowed(spec.requires, connected)).map(spec => [
    spec.id, createTool({
      id: spec.id, description: spec.description, inputSchema: spec.input,
      execute: async input => {
        const ids = "source" in spec.requires ? await sourceIds() : connected;
        if (!allowed(spec.requires, ids)) throw new Error("Tool unavailable");
        const value = await spec.execute(input, cancellation, runtime);
        if (!allowed(spec.requires, "source" in spec.requires ? await sourceIds() : ids)) throw new Error("Tool unavailable");
        return value;
      },
    }),
  ]));
}
