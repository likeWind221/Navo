import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, expect, it } from "vitest";
import { createApp } from "../../../src/app.js";
import type { EmbeddingProvider } from "../../../src/embedding/types.js";
import { CHUNKER_VERSION } from "../../../src/resource/content/chunker.js";
import { LEGACY_CHUNK_SCHEMA } from "../../../src/storage/resource/indexing.js";
import { DROP_CHUNK_STORAGE, rawSql, removeRoots, temporaryDatabase } from "../../helpers/storage.js";
import { cleanup, close, contexts, fixture, open, publish } from "../graph/fixture.js";

const roots: string[] = [];
afterEach(async () => {
  await cleanup();
  await removeRoots(roots);
});

it("indexes Chunk terms without Embedding and reuses the same Chunk across models", async () => {
  const path = await temporaryDatabase(roots, "navo-lexical-");
  const workspace = join(dirname(path), "workspace");
  await mkdir(workspace);
  const node = { session: { model: { provider: "mock", model: "test" } } };
  const ctx = await createApp({ storage: { path }, node });
  contexts.push(ctx);
  const project = ctx.projects.create({ name: "Lexical work", goal: null });
  await ctx.projectWorkspaces.create(project.id, workspace);
  const resource = await publish(ctx, project.id, workspace, "report.md", "ＢＵＧ-049搜索，BUG-049");
  const source = { project_id: project.id, resource_id: resource.id, source_asset_generation: resource.assetGeneration,
    chunker_version: CHUNKER_VERSION };
  const [chunk] = ctx.storage.atomic(tx => {
    const setId = tx.getChunkSet(source)!;
    expect(tx.hasLexicalIndex(setId)).toBe(true);
    expect(tx.listIndexBuilds()).toEqual([]);
    return tx.listChunkSet(setId);
  });
  const db = new DatabaseSync(path);
  try {
    expect(db.prepare("SELECT term, frequency FROM resource_lexical_terms WHERE chunk_id = ? ORDER BY term").all(chunk!.chunk_id))
      .toEqual([{ term: "bug-049", frequency: 2 }, { term: "搜索", frequency: 1 }]);
    expect(db.prepare("SELECT token_count FROM resource_lexical_lengths WHERE chunk_id = ?").get(chunk!.chunk_id))
      .toEqual({ token_count: 3 });
  } finally { db.close(); }
  await close(ctx);

  for (const model of ["first", "second"]) {
    const embedding: EmbeddingProvider = { id: "test", model, revision: null, dimension: 2,
      documentTemplateVersion: "d1", queryTemplateVersion: "q1", async embedMany({ inputs }) { return inputs.map(() => [1, 0]); } };
    const reopened = await createApp({ storage: { path }, node, embedding });
    contexts.push(reopened);
    await reopened.resourceIndex.idle();
    const [build] = reopened.storage.atomic(tx => tx.listIndexBuilds("active"));
    expect(build?.embedding_model).toBe(model);
    expect(reopened.storage.atomic(tx => tx.listBuildChunks(build!.build_id).map(row => row.chunk_id))).toEqual([chunk!.chunk_id]);
    await close(reopened);
  }
});

it("migrates a v9 Chunk with a saved vector and graph evidence without rebuilding either", async () => {
  const { ctx, project, workspace, path, llm } = await fixture(undefined, { persistent: true });
  const resource = await publish(ctx, project.id, workspace);
  const before = ctx.resourceGraph.read(project.id, { kind: "main" });
  const graphRequests = llm.requests.length;
  const { build, chunk } = ctx.storage.atomic(tx => {
    const [build] = tx.listIndexBuilds("active");
    return { build: build!, chunk: tx.listBuildChunks(build!.build_id)[0]! };
  });
  expect(before.relations[0]?.evidence[0]?.chunkId).toBe(chunk.chunk_id);
  await close(ctx);
  rawSql(path, `
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TEMP TABLE old_chunks AS SELECT c.chunk_id, v.build_id, c.ordinal, c.text, c.embedding_text,
      c.start_offset_utf16, c.end_offset_utf16, c.heading_path_json, c.structure, c.page_map_json, v.embedding
      FROM resource_chunks c JOIN resource_chunk_vectors v USING(chunk_id);
    ${DROP_CHUNK_STORAGE}
    ${LEGACY_CHUNK_SCHEMA}
    INSERT INTO resource_chunks SELECT * FROM old_chunks;
    DROP TABLE node_runs;
    PRAGMA user_version = 9;
    COMMIT;
  `);

  const migrated = await open(path, llm);
  await migrated.resourceIndex.idle();
  await migrated.resourceGraph.idle();
  expect(migrated.storage.atomic(tx => tx.listIndexBuilds())).toEqual([build]);
  expect(migrated.storage.atomic(tx => tx.listBuildChunks(build.build_id)[0]?.embedding)).toEqual(chunk.embedding);
  expect(migrated.resourceGraph.read(project.id, { kind: "main" })).toEqual(before);
  expect(migrated.storage.atomic(tx => tx.hasLexicalIndex(build.build_id))).toBe(true);
  expect(migrated.storage.atomic(tx => tx.getSearchChunk(project.id, chunk.chunk_id, CHUNKER_VERSION)?.resource_id)).toBe(resource.id);
  expect(migrated.storage.atomic(tx => tx.searchLexicalChunks({
    projectId: project.id, resourceIds: [resource.id], chunkerVersion: CHUNKER_VERSION, query: "Alice", limit: 10,
  }))).toEqual([chunk.chunk_id]);
  expect(llm.requests).toHaveLength(graphRequests);
});

it("ranks with scoped BM25 statistics and normalizes mixed-language queries", async () => {
  const { ctx, project, workspace } = await fixture();
  const alpha = await publish(ctx, project.id, workspace, "alpha.md", "搜索 ＡＬＰＨＡ-049 ALPHA-049");
  const beta = await publish(ctx, project.id, workspace, "beta.md", "搜索 beta beta");
  const common = await publish(ctx, project.id, workspace, "common.md", "搜索 alpha-049 filler");
  const long = await publish(ctx, project.id, workspace, "long.md", "needle several unrelated extra words");
  const short = await publish(ctx, project.id, workspace, "short.md", "needle");
  const search = (query: string, resourceIds: readonly string[], limit = 10) => ctx.storage.atomic(tx =>
    tx.searchLexicalChunks({ projectId: project.id, chunkerVersion: CHUNKER_VERSION, query, resourceIds, limit })
      .map(id => tx.getSearchChunk(project.id, id, CHUNKER_VERSION)?.resource_id));

  const pair = [alpha.id, beta.id];
  const tied = [...pair].sort((left, right) => left.localeCompare(right));
  expect(search("Ａｌｐｈａ-049 beta 搜索", [...pair, common.id])).toEqual([beta.id, alpha.id, common.id]);
  expect(search("搜索 beta Ａｌｐｈａ-049 alpha-049", pair)).toEqual(tied);
  expect(search("alpha-049", [alpha.id, common.id], 1)).toEqual([alpha.id]);
  expect(search("needle", [long.id, short.id])).toEqual([short.id, long.id]);
  expect(search("！？", pair)).toEqual([]);
  expect(search("搜索", [])).toEqual([]);
});
