import type { DatabaseSync } from "node:sqlite";
import type { NodeRunSnapshot } from "../../../shared/http/run.js";

export const NODE_RUN_SCHEMA = `
CREATE TABLE node_runs (
  run_id TEXT PRIMARY KEY,
  principal TEXT NOT NULL,
  project_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  request_id TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  UNIQUE (principal, project_id, node_id, request_id)
) STRICT;
CREATE INDEX node_runs_by_node ON node_runs (project_id, node_id);
`;

export interface StoredNodeRun {
  readonly principal: string;
  readonly requestId: string;
  readonly inputHash: string;
  readonly snapshot: NodeRunSnapshot;
}

export function nodeRunStorage(db: DatabaseSync) {
  function decode(row: Record<string, unknown> | undefined): StoredNodeRun | undefined {
    if (row === undefined) return undefined;
    return {
      principal: String(row.principal), requestId: String(row.request_id),
      inputHash: String(row.input_hash), snapshot: JSON.parse(String(row.snapshot)) as NodeRunSnapshot,
    };
  }

  return {
    interrupt() {
      db.exec(`UPDATE node_runs SET snapshot = json_set(snapshot,
        '$.status', 'interrupted', '$.sequence', json_extract(snapshot, '$.sequence') + 1)
        WHERE json_extract(snapshot, '$.status') IN ('running', 'cancelling')`);
    },
    insert(record: StoredNodeRun) {
      const { snapshot, principal, requestId, inputHash } = record;
      db.prepare("INSERT INTO node_runs VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(snapshot.runId, principal, snapshot.projectId, snapshot.nodeId, requestId, inputHash, JSON.stringify(snapshot));
    },
    update(snapshot: NodeRunSnapshot) {
      db.prepare("UPDATE node_runs SET snapshot = ? WHERE run_id = ?")
        .run(JSON.stringify(snapshot), snapshot.runId);
    },
    get(runId: string) {
      return decode(db.prepare("SELECT * FROM node_runs WHERE run_id = ?").get(runId));
    },
    request(principal: string, projectId: string, nodeId: string, requestId: string) {
      return decode(db.prepare("SELECT * FROM node_runs WHERE principal = ? AND project_id = ? AND node_id = ? AND request_id = ?")
        .get(principal, projectId, nodeId, requestId));
    },
    latest(projectId: string, nodeId: string) {
      return decode(db.prepare("SELECT * FROM node_runs WHERE project_id = ? AND node_id = ? ORDER BY rowid DESC LIMIT 1")
        .get(projectId, nodeId));
    },
  };
}
