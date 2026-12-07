import type { DatabaseSync } from "node:sqlite";
import type { StoredChunk } from "./chunks.js";
import { tokenizeLexical } from "./lexical.js";

export interface RetrievalTransaction {
  getSearchChunk(projectId: string, chunkId: string, chunkerVersion: string): SearchChunk | undefined;
  searchLexicalChunks(input: LexicalSearchInput): readonly string[];
}

interface LexicalSearchInput {
  readonly projectId: string;
  readonly resourceIds: readonly string[];
  readonly chunkerVersion: string;
  readonly query: string;
  readonly limit: number;
}

interface SearchChunk extends StoredChunk {
  readonly resource_id: string;
  readonly source_asset_generation: number;
}

interface LexicalMatch {
  readonly chunk_id: string;
  readonly resource_id: string;
  readonly ordinal: number;
  readonly token_count: number;
  readonly frequency: number;
  readonly document_frequency: number;
  readonly document_count: number;
  readonly average_length: number;
}

const BM25_K1 = 1.2;
const BM25_B = 0.75;

export function retrievalTransaction(db: DatabaseSync): RetrievalTransaction {
  return {
    getSearchChunk(projectId, chunkId, chunkerVersion) {
      return db.prepare(`SELECT c.*, s.resource_id, s.source_asset_generation
        FROM resource_chunks c JOIN resource_chunk_sets s ON s.set_id = c.set_id
        JOIN resource_content body ON body.project_id = s.project_id AND body.resource_id = s.resource_id
        WHERE s.project_id = ? AND s.chunker_version = ? AND s.canonical = 1 AND c.chunk_id = ?
          AND body.status = 'ready' AND body.source_asset_generation = s.source_asset_generation`)
        .get(projectId, chunkerVersion, chunkId) as unknown as SearchChunk | undefined;
    },
    searchLexicalChunks({ projectId, resourceIds, chunkerVersion, query, limit }) {
      const terms = [...new Set(tokenizeLexical(query))];
      if (resourceIds.length === 0 || terms.length === 0 || limit <= 0) return [];

      // Corpus statistics and matching postings share the same current, visible Chunk set.
      const matches = db.prepare(`
        WITH visible AS MATERIALIZED (
          SELECT c.chunk_id, s.resource_id, c.ordinal, lengths.token_count
          FROM resource_chunk_sets s
          JOIN resource_content body ON body.project_id = s.project_id AND body.resource_id = s.resource_id
            AND body.source_asset_generation = s.source_asset_generation AND body.status = 'ready'
          JOIN resource_lexical_sets lexical ON lexical.set_id = s.set_id
          JOIN resource_chunks c ON c.set_id = s.set_id
          JOIN resource_lexical_lengths lengths ON lengths.chunk_id = c.chunk_id
          WHERE s.project_id = ? AND s.chunker_version = ? AND s.canonical = 1
            AND s.resource_id IN (SELECT value FROM json_each(?))
        ), stats AS (
          SELECT COUNT(*) AS document_count, AVG(token_count) AS average_length FROM visible
        )
        SELECT visible.*, postings.frequency, stats.*,
          COUNT(*) OVER (PARTITION BY postings.term) AS document_frequency
        FROM json_each(?) query_terms
        JOIN resource_lexical_terms postings ON postings.term = query_terms.value
        JOIN visible ON visible.chunk_id = postings.chunk_id
        CROSS JOIN stats
        ORDER BY postings.term
      `).iterate(projectId, chunkerVersion, JSON.stringify(resourceIds), JSON.stringify(terms)) as unknown as Iterable<LexicalMatch>;

      const candidates = new Map<string, { readonly row: LexicalMatch; score: number }>();
      for (const row of matches) {
        const { document_count: count, document_frequency: df, token_count: length, average_length: average, frequency: tf } = row;
        const idf = Math.log1p((count - df + 0.5) / (df + 0.5));
        const normalization = BM25_K1 * (1 - BM25_B + BM25_B * length / average);
        const score = idf * (tf * (BM25_K1 + 1)) / (tf + normalization);
        const existing = candidates.get(row.chunk_id);
        if (existing === undefined) candidates.set(row.chunk_id, { row, score });
        else existing.score += score;
      }
      return [...candidates.values()]
        .sort((left, right) => right.score - left.score || left.row.resource_id.localeCompare(right.row.resource_id)
          || left.row.ordinal - right.row.ordinal || left.row.chunk_id.localeCompare(right.row.chunk_id))
        .slice(0, limit).map(({ row }) => row.chunk_id);
    },
  };
}
