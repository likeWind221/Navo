import type { Context } from "cordis";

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
  await ctx.plugin(ResourceService, config.resources);
  await ctx.plugin(ResourceRecovery);
  await ctx.plugin(ContentProcessor);
  await ctx.plugin(ResourceIndexProcessor, indexing);
  await ctx.plugin(IndexSearch, indexing);
  await ctx.plugin(ResourceGraph, config.graph);
  await ctx.plugin(ResourceRetrieval);
  await ctx.plugin(UserResourceService);
  await ctx.plugin(UserResourceSearch);
}

export function startResourceWorkers(ctx: Context): void {
  ctx.content.start();
  ctx.resourceIndex.start();
  ctx.resourceGraph.start();
}
