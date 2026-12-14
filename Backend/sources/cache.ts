import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { DetailResult } from "./index.js";

export interface DetailCache {
  read(source: string, account: string, id: string): DetailResult | undefined;
  write(account: string, result: DetailResult): void;
  clear(source: string): void;
  close(): void;
}

export function openDetailCache(directory = join(homedir(), ".navo", "cache")): DetailCache {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, "details.db"));
  db.exec(`CREATE TABLE IF NOT EXISTS details (
    source TEXT, account TEXT, id TEXT, saved INTEGER, payload TEXT,
    PRIMARY KEY(source, account, id)
  )`);
  const ttl = 5 * 60_000;
  const lookup = db.prepare("SELECT payload FROM details WHERE source=? AND account=? AND id=? AND saved>?");
  return {
    read(source, account, id) {
      const row = lookup.get(source, account, id, Date.now() - ttl);
      if (!row) return;
      const result = JSON.parse(String(row.payload)) as DetailResult;
      if (result.entry?.type === "video" && !result.entry.videoUrl) return;
      if (result.sourceId !== source || result.entry?.id !== id) return;
      const { nextCursor, ...entry } = result.entry as DetailResult["entry"] & { nextCursor?: string };
      if (nextCursor || (entry.comments?.length ?? 0) > 10) {
        return { ...result, entry: { ...entry, comments: entry.comments?.slice(0, 10), commentStatus: "partial" } };
      }
      return result;
    },
    write(account, result) {
      const { entry, sourceId } = result;
      if (entry.type === "video" && !entry.videoUrl) return;
      db.prepare("INSERT OR REPLACE INTO details VALUES (?,?,?,?,?)")
        .run(sourceId, account, entry.id, Date.now(), JSON.stringify(result));
      db.prepare("DELETE FROM details WHERE saved<=? OR rowid IN (SELECT rowid FROM details ORDER BY saved DESC LIMIT -1 OFFSET 100)")
        .run(Date.now() - ttl);
    },
    clear(source) { db.prepare("DELETE FROM details WHERE source=?").run(source); },
    close() { db.close(); },
  };
}
