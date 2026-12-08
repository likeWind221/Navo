import type { DatabaseSync } from "node:sqlite";
import { CHUNK_SET_SCHEMA, CHUNK_TABLE_SCHEMA, CHUNK_VECTOR_SCHEMA } from "../chunks.js";
import { LEXICAL_SCHEMA } from "../lexical.js";

export function migrateChunkStorage(db: DatabaseSync): void {
  db.exec(`
    PRAGMA legacy_alter_table = ON;
    ALTER TABLE resource_chunks RENAME TO resource_chunks_v9;
    PRAGMA legacy_alter_table = OFF;
    ${CHUNK_SET_SCHEMA}
    ${CHUNK_TABLE_SCHEMA}
    ${CHUNK_VECTOR_SCHEMA}
    ${LEXICAL_SCHEMA}
    INSERT INTO resource_chunk_sets
    SELECT build_id, project_id, resource_id, source_asset_generation, chunker_version,
      row_number() OVER (
        PARTITION BY project_id, resource_id, source_asset_generation, chunker_version
        ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'building' THEN 1 ELSE 2 END,
          created_at DESC, build_id
      ) = 1
    FROM resource_index_builds;
    INSERT INTO resource_chunks
    SELECT chunk_id, build_id, ordinal, text, embedding_text, start_offset_utf16, end_offset_utf16,
      heading_path_json, structure, page_map_json
    FROM resource_chunks_v9;
    INSERT INTO resource_chunk_vectors
    SELECT build_id, chunk_id, embedding FROM resource_chunks_v9;
    UPDATE resource_index_builds SET status = 'superseded'
      WHERE status = 'building' AND build_id IN (SELECT set_id FROM resource_chunk_sets WHERE canonical = 0);
    DROP TABLE resource_chunks_v9;
    PRAGMA user_version = 10;
  `);
}
