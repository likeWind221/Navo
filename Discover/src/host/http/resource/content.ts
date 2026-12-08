import type { Context } from "../../../lifecycle.js";

import type {
  ResourceContentCancelInputV1,
  ResourceContentCancelResultV1,
  ResourceContentRetryInputV1,
  ResourceContentRetryResultV1,
} from "../../../../shared/http/resource/content.js";
import { createProjectId, createResourceId } from "../../../brand/index.js";
import { toResourceFailure } from "./failure.js";

export function createResourceContentRetryHandler(
  ctx: Context,
): (input: ResourceContentRetryInputV1, signal: AbortSignal) => Promise<ResourceContentRetryResultV1> {
  return async (input, signal) => {
    signal.throwIfAborted();
    try {
      const result = ctx.userResources.retryContent({
        projectId: createProjectId(input.projectId),
        resourceId: createResourceId(input.resourceId),
        expectedRevision: input.expectedRevision,
      });
      return result;
    } catch (error: unknown) {
      throw toResourceFailure(error);
    }
  };
}

export function createResourceContentCancelHandler(
  ctx: Context,
): (input: ResourceContentCancelInputV1, signal: AbortSignal) => Promise<ResourceContentCancelResultV1> {
  return async (input, signal) => {
    signal.throwIfAborted();
    try {
      const result = ctx.userResources.cancelContent({
        projectId: createProjectId(input.projectId),
        resourceId: createResourceId(input.resourceId),
        expectedRevision: input.expectedRevision,
      });
      return result;
    } catch (error: unknown) {
      throw toResourceFailure(error);
    }
  };
}
