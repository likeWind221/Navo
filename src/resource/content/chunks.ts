import { randomUUID } from "node:crypto";
import type { ChunkSource, ChunkTransaction } from "../../storage/resource/chunks.js";
import type { ResourceContentRecord } from "../../storage/resource/content.js";
import { CHUNKER_VERSION, chunkText } from "./chunker.js";

export function currentChunkSource(content: ResourceContentRecord): ChunkSource {
  return {
    project_id: content.project_id, resource_id: content.resource_id,
    source_asset_generation: content.source_asset_generation, chunker_version: CHUNKER_VERSION,
  };
}

export function prepareContentChunks(tx: ChunkTransaction, content: ResourceContentRecord, type: string): void {
  if (content.status !== "ready" || content.body === null) return;
  const source = currentChunkSource(content);
  if (tx.getChunkSet(source) !== undefined) return;
  const setId = randomUUID();
  const chunks = chunkText({ text: content.body, type, pageMap: parsePageMap(content.page_map_json) });
  tx.insertChunkSet(setId, source, chunks.map(chunk => ({
    chunk_id: `${setId}:${String(chunk.ordinal).padStart(8, "0")}`, ordinal: chunk.ordinal,
    text: chunk.text, embedding_text: chunk.embeddingText, start_offset_utf16: chunk.startOffsetUtf16,
    end_offset_utf16: chunk.endOffsetUtf16, heading_path_json: JSON.stringify(chunk.headingPath),
    structure: chunk.structure, page_map_json: JSON.stringify(chunk.pages),
  })));
}

function parsePageMap(value: string | null): readonly { readonly page: number; readonly start: number; readonly end: number }[] {
  if (value === null) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.some(page => typeof page !== "object" || page === null || !("page" in page) || !("start" in page) || !("end" in page)
    || !Number.isSafeInteger(page.page) || !Number.isSafeInteger(page.start) || !Number.isSafeInteger(page.end))) throw new Error("Stored page map is invalid.");
  return parsed as readonly { readonly page: number; readonly start: number; readonly end: number }[];
}
