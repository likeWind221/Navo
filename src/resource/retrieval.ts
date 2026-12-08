import { Service, type Context } from "cordis";
import type { ResourceId } from "../brand/index.js";
import { EmbeddingError } from "../embedding/errors.js";
import type { ProjectResource } from "./model.js";
import { ResourceIndexError } from "./index/errors.js";
import { CHUNKER_VERSION } from "./content/chunker.js";
import { chunkMetadata } from "./index/metadata.js";
import { insideFolder, normalizeLibraryPath } from "./library.js";
import type { IndexSearchResult } from "./index/search.js";
import { fuseRanks } from "./retrieval/fusion.js";
import type { RankedChunk, RetrievalChunk, RetrievalRequest, RetrievalResult } from "./retrieval/types.js";

const LEXICAL_TOP_K = 30;

export class ResourceRetrieval extends Service {
  static inject = ["storage", "resources", "indexSearch"];

  constructor(ctx: Context) { super(ctx, "retrieval"); }

  async search(request: RetrievalRequest): Promise<readonly RetrievalResult[]> {
    return this.searchScoped(request, () => this.ctx.resources.listVisible(request.projectId, request.viewer));
  }

  async searchUser(request: Omit<RetrievalRequest, "viewer">,
    userScope: () => readonly ProjectResource[]): Promise<readonly RetrievalResult[]> {
    return this.searchScoped({ ...request, userScope }, userScope);
  }

  private async searchScoped(request: RetrievalRequest | UserRetrievalRequest,
    scope: () => readonly ProjectResource[]): Promise<readonly RetrievalResult[]> {
    const query = request.query.trim();
    const topK = request.topK ?? 10;
    const vectorTopK = request.vectorTopK ?? 30;
    const mode = request.mode ?? "hybrid";
    if (!query || query.length > 4096 || !Number.isSafeInteger(topK) || topK < 1 || topK > 100
      || !Number.isSafeInteger(vectorTopK) || vectorTopK < 1 || vectorTopK > 100
      || !["hybrid", "vector"].includes(mode)) {
      throw new ResourceIndexError("invalid-query", "Retrieval requires a query of 1–4096 characters, topK and vectorTopK 1–100.");
    }
    if (request.folder !== undefined && request.folder !== "") normalizeLibraryPath(request.folder);
    request.signal?.throwIfAborted();
    const resources = this.scope(request, scope);
    if (resources.length === 0) return [];
    const vectorRequest = { ...request, query, resourceIds: resources.map(resource => resource.id), topK: vectorTopK };
    let vectors: readonly IndexSearchResult[] = [];
    let vectorFailure: EmbeddingError | undefined;
    try {
      vectors = "userScope" in vectorRequest
        ? await this.ctx.indexSearch.searchUser(vectorRequest)
        : await this.ctx.indexSearch.search(vectorRequest);
    } catch (error) {
      request.signal?.throwIfAborted();
      if (mode === "vector") throw error;
      if (error instanceof EmbeddingError && (error.code === "request-failed" || error.code === "model-unavailable"
        || error.code === "authentication-failed")) {
        vectorFailure = error;
      } else if (!(error instanceof ResourceIndexError && error.code === "embedding-unconfigured")) {
        throw error;
      }
    }
    request.signal?.throwIfAborted();
    const vectorHits: RankedChunk[] = vectors.map(hit => ({ chunkId: hit.chunkId, route: "vector", paths: [] }));
    const groups = new Map<ResourceId, { resource: ProjectResource; fusionScore: number; chunks: RetrievalChunk[] }>();
    const allowed = new Map(this.scope(request, scope).map(resource => [resource.id, resource]));
    this.ctx.storage.atomic(tx => {
      const lexicalHits: RankedChunk[] = mode === "hybrid" && allowed.size > 0
        ? tx.searchLexicalChunks({ projectId: request.projectId, resourceIds: [...allowed.keys()],
          chunkerVersion: CHUNKER_VERSION, query, limit: LEXICAL_TOP_K })
          .map(chunkId => ({ chunkId, route: "bm25", paths: [] }))
        : [];
      const fused = fuseRanks([vectorHits, lexicalHits]);
      let selected = 0;
      for (const hit of fused) {
        const row = tx.getSearchChunk(request.projectId, hit.chunkId, CHUNKER_VERSION);
        const resource = row === undefined ? undefined : allowed.get(row.resource_id as ResourceId);
        if (row === undefined || resource?.assetGeneration !== row.source_asset_generation) continue;
        const group = groups.get(resource.id) ?? { resource, fusionScore: hit.score, chunks: [] };
        if (group.chunks.length >= 3) continue;
        group.chunks.push({ resourceId: resource.id, chunkId: row.chunk_id, ordinal: row.ordinal, rank: ++selected,
          text: row.text, startOffsetUtf16: row.start_offset_utf16, endOffsetUtf16: row.end_offset_utf16,
          ...chunkMetadata(row),
          assetGeneration: resource.assetGeneration, fusionScore: hit.score, matches: hit.matches, paths: hit.paths });
        groups.set(resource.id, group);
        if (selected === topK) break;
      }
    });
    if (groups.size === 0 && vectorFailure !== undefined) throw vectorFailure;
    return [...groups.values()].map(({ resource, fusionScore, chunks }) => ({ resourceId: resource.id, name: resource.name,
      libraryPath: resource.libraryPath, assetGeneration: resource.assetGeneration, fusionScore, chunks }));
  }

  private scope(request: RetrievalRequest | UserRetrievalRequest, scope: () => readonly ProjectResource[]): readonly ProjectResource[] {
    const ids = request.resourceIds === undefined ? undefined : new Set(request.resourceIds);
    return scope().filter(resource => (ids === undefined || ids.has(resource.id))
      && (!request.folder || insideFolder(resource.libraryPath, request.folder)));
  }
}

type UserRetrievalRequest = Omit<RetrievalRequest, "viewer"> & {
  readonly userScope: () => readonly ProjectResource[];
};

declare module "cordis" { interface Context { retrieval: ResourceRetrieval } }
