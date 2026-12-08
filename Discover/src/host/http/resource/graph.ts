import type { Context } from "../../../lifecycle.js";
import type { ResourceGraphStatusInputV1, ResourceGraphStatusResultV1 } from "../../../../shared/http/resource/graph.js";
import { createProjectId, createResourceId } from "../../../brand/index.js";
import { toResourceFailure } from "./failure.js";

export function createResourceGraphStatusHandler(
  ctx: Context,
): (input: ResourceGraphStatusInputV1, signal: AbortSignal) => Promise<ResourceGraphStatusResultV1> {
  return async (input, signal) => {
    try {
      signal.throwIfAborted();
      const projectId = createProjectId(input.projectId);
      const visible = new Map(ctx.userResources.listForSearch(projectId).map(resource => [String(resource.id), resource]));
      const resources = input.resourceIds.map(resourceId => {
        const resource = visible.get(resourceId);
        if (resource === undefined) return {
          resourceId, status: "unavailable" as const, assetGeneration: null, errorCode: null, readable: false,
        };
        const graph = ctx.resourceGraph.describe(projectId, createResourceId(resourceId));
        return { resourceId, ...graph, assetGeneration: resource.assetGeneration };
      });
      signal.throwIfAborted();
      return { projectId: input.projectId, configured: ctx.resourceGraph.isConfigured(), resources };
    } catch (error: unknown) {
      throw toResourceFailure(error);
    }
  };
}
