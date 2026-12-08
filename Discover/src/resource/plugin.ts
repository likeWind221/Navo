import type { Context } from "../lifecycle.js";

import type { EmbeddingProvider } from "../embedding/types.js";
import { ContentProcessor } from "./content.js";
import { ResourceGraph } from "./graph.js";
import type { GraphConfig } from "./graph/extraction.js";
import { ResourceRecovery, ResourceService, type ResourceConfig } from "./index.js";
import { ResourceIndexProcessor } from "./index/processor.js";
import { IndexSearch } from "./index/search.js";
import { ResourceRetrieval } from "./retrieval.js";
import { UserResourceService } from "./user.js";
import { UserResourceSearch } from "./user/search.js";

export interface ResourcePluginConfig {
  readonly resources?: ResourceConfig;
  readonly embedding?: EmbeddingProvider;
  readonly graph?: GraphConfig;
}

export async function ResourcePlugin(ctx: Context, config: ResourcePluginConfig): Promise<void> {
  const indexing = config.embedding === undefined ? {} : { provider: config.embedding };
  ctx.resources = new ResourceService(ctx, config.resources);
  await ResourceRecovery(ctx);
  ctx.content = new ContentProcessor(ctx);
  ctx.resourceIndex = new ResourceIndexProcessor(ctx, indexing);
  ctx.indexSearch = new IndexSearch(ctx, indexing);
  ctx.resourceGraph = new ResourceGraph(ctx, config.graph);
  ctx.retrieval = new ResourceRetrieval(ctx);
  ctx.userResources = new UserResourceService(ctx);
  ctx.userResourceSearch = new UserResourceSearch(ctx);
}

export function startResourceWorkers(ctx: Context): void {
  ctx.content.start();
  ctx.resourceIndex.start();
  ctx.resourceGraph.start();
}
