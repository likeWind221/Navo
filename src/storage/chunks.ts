import type { DatabaseSync } from "node:sqlite";

export interface ChunkSource {
  readonly project_id: string;
  readonly resource_id: string;
  readonly source_asset_generation: number;
  readonly chunker_version: string;
}

export interface StoredChunk {
  readonly chunk_id: string;
  readonly ordinal: number;
  readonly text: string;
  readonly embedding_text: string;
  readonly start_offset_utf16: number;
  readonly end_offset_utf16: number;
  readonly heading_path_json: string;
  readonly structure: string;
  readonly page_map_json: string;
}

export interface ChunkTransaction {
  getChunkSet(source: ChunkSource): string | undefined;
  insertChunkSet(setId: string, source: ChunkSource, chunks: readonly StoredChunk[]): void;
  listChunkSet(setId: string): readonly StoredChunk[];
}

export const CHUNK_SET_SCHEMA = `
CREATE TABLE resource_chunk_sets (
  set_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  source_asset_generation INTEGER NOT NULL CHECK (source_asset_generation >= 1),
  chunker_version TEXT NOT NULL,
  canonical INTEGER NOT NULL CHECK (canonical IN (0, 1))
) STRICT;
CREATE UNIQUE INDEX resource_chunk_set_current
  ON resource_chunk_sets(project_id, resource_id, source_asset_generation, chunker_version) WHERE canonical = 1;
`;

export const CHUNK_TABLE_SCHEMA = `
CREATE TABLE resource_chunks (
  chunk_id TEXT PRIMARY KEY CHECK (length(trim(chunk_id)) > 0),
  set_id TEXT NOT NULL REFERENCES resource_chunk_sets(set_id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
  text TEXT NOT NULL,
  embedding_text TEXT NOT NULL,
  start_offset_utf16 INTEGER NOT NULL CHECK (start_offset_utf16 >= 0),
  end_offset_utf16 INTEGER NOT NULL CHECK (end_offset_utf16 >= start_offset_utf16),
  heading_path_json TEXT NOT NULL CHECK (json_valid(heading_path_json) AND json_type(heading_path_json) = 'array'),
  structure TEXT NOT NULL CHECK (structure IN ('heading', 'paragraph', 'list', 'code', 'table', 'mixed')),
  page_map_json TEXT NOT NULL CHECK (json_valid(page_map_json) AND json_type(page_map_json) = 'array'),
  UNIQUE (set_id, ordinal)
) STRICT;
`;

export const CHUNK_VECTOR_SCHEMA = `
CREATE TABLE resource_chunk_vectors (
  build_id TEXT NOT NULL REFERENCES resource_index_builds(build_id) ON DELETE CASCADE,
  chunk_id TEXT NOT NULL REFERENCES resource_chunks(chunk_id) ON DELETE CASCADE,
  embedding BLOB,
  PRIMARY KEY (build_id, chunk_id)
) STRICT;
`;

export function chunkTransaction(db: DatabaseSync): ChunkTransaction {
  return {
    getChunkSet(source) {
      return db.prepare(`SELECT set_id FROM resource_chunk_sets WHERE project_id = ? AND resource_id = ?
        AND source_asset_generation = ? AND chunker_version = ? AND canonical = 1`)
        .get(source.project_id, source.resource_id, source.source_asset_generation, source.chunker_version)?.set_id as string | undefined;
    },
    insertChunkSet(setId, source, chunks) {
      db.prepare("INSERT INTO resource_chunk_sets VALUES (?, ?, ?, ?, ?, 1)")
        .run(setId, source.project_id, source.resource_id, source.source_asset_generation, source.chunker_version);
      const insert = db.prepare("INSERT INTO resource_chunks VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      for (const chunk of chunks) {
        insert.run(chunk.chunk_id, setId, chunk.ordinal, chunk.text, chunk.embedding_text, chunk.start_offset_utf16,
          chunk.end_offset_utf16, chunk.heading_path_json, chunk.structure, chunk.page_map_json);
      }
    },
    listChunkSet(setId) {
      return db.prepare("SELECT * FROM resource_chunks WHERE set_id = ? ORDER BY ordinal")
        .all(setId) as unknown as StoredChunk[];
    },
  };
}
