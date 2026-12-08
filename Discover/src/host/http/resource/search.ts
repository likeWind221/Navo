import type { ResourceSearchInputV1, ResourceSearchResultV1 } from "../../../../shared/http/resource/search.js";
import type { Context } from "../../../lifecycle.js";
import { createProjectId } from "../../../brand/index.js";
import { toResourceFailure } from "./failure.js";

export function createResourceSearchHandler(ctx: Context): (input: ResourceSearchInputV1, signal: AbortSignal) => Promise<ResourceSearchResultV1> {
  return async (input, signal) => {
    try {
      signal.throwIfAborted();
      const result = await ctx.userResources.search({
        projectId: createProjectId(input.projectId), query: input.query, folder: input.folder,
        limit: input.limit, offset: input.offset, ...(input.searchToken === undefined ? {} : { searchToken: input.searchToken }),
      }, signal);
      signal.throwIfAborted();
      return result as ResourceSearchResultV1;
    } catch (error) {
      throw toResourceFailure(error);
    }
  };
}
