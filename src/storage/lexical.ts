import type { DatabaseSync } from "node:sqlite";
import type { StoredChunk } from "./chunks.js";

export interface LexicalTransaction {
  hasLexicalIndex(setId: string): boolean;
  indexLexicalSet(setId: string, chunks: readonly StoredChunk[]): void;
}

export const LEXICAL_SCHEMA = `
CREATE TABLE resource_lexical_sets (
  set_id TEXT PRIMARY KEY REFERENCES resource_chunk_sets(set_id) ON DELETE CASCADE
) STRICT;
CREATE TABLE resource_lexical_lengths (
  chunk_id TEXT PRIMARY KEY REFERENCES resource_chunks(chunk_id) ON DELETE CASCADE,
  token_count INTEGER NOT NULL CHECK (token_count >= 0)
) STRICT;
CREATE TABLE resource_lexical_terms (
  term TEXT NOT NULL,
  chunk_id TEXT NOT NULL REFERENCES resource_lexical_lengths(chunk_id) ON DELETE CASCADE,
  frequency INTEGER NOT NULL CHECK (frequency > 0),
  PRIMARY KEY (term, chunk_id)
) STRICT;
`;

const chineseWords = new Intl.Segmenter("zh", { granularity: "word" });

export function tokenizeLexical(text: string): readonly string[] {
  const words = text.normalize("NFKC").toLowerCase()
    .match(/\p{Script=Han}+|[[\p{L}\p{N}]--\p{Script=Han}]+(?:[\-_][[\p{L}\p{N}]--\p{Script=Han}]+)*/gv) ?? [];
  return words.flatMap(word => /\p{Script=Han}/u.test(word)
    ? [...chineseWords.segment(word)].filter(part => part.isWordLike).map(part => part.segment)
    : [word]);
}

export function lexicalTransaction(db: DatabaseSync): LexicalTransaction {
  return {
    hasLexicalIndex(setId) {
      return db.prepare("SELECT 1 FROM resource_lexical_sets WHERE set_id = ?").get(setId) !== undefined;
    },
    indexLexicalSet(setId, chunks) {
      db.prepare("INSERT INTO resource_lexical_sets VALUES (?)").run(setId);
      const insertLength = db.prepare("INSERT INTO resource_lexical_lengths VALUES (?, ?)");
      const insertTerm = db.prepare("INSERT INTO resource_lexical_terms VALUES (?, ?, ?)");
      for (const chunk of chunks) {
        const tokens = tokenizeLexical(chunk.text);
        const frequencies = new Map<string, number>();
        for (const token of tokens) frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
        insertLength.run(chunk.chunk_id, tokens.length);
        for (const [term, frequency] of frequencies) insertTerm.run(term, chunk.chunk_id, frequency);
      }
    },
  };
}
