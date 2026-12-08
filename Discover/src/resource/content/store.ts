import type { ProjectId, ResourceId } from "../../brand/index.js";
import { createProjectId, createResourceId } from "../../brand/index.js";
import type { StorageService } from "../../storage/index.js";
import type { ResourceContentRecord } from "../../storage/resource/content.js";
import type { ProjectStore } from "../../project/store.js";
import type { ResourceService } from "../index.js";
import type { ContentExtraction } from "./extraction.js";
import type { ContentError } from "./errors.js";
import { currentChunkSource, prepareContentChunks } from "./chunks.js";

export class ResourceContentStore {
  constructor(private readonly storage: StorageService, private readonly resources: ResourceService,
    private readonly projects: ProjectStore) {}

  get(projectId: ProjectId, resourceId: ResourceId): ResourceContentRecord | undefined {
    const resource = this.resources.get(projectId, resourceId);
    if (resource === undefined) return undefined;
    const row = this.storage.atomic(tx => tx.getResourceContent(projectId, resourceId));
    return row?.source_asset_generation === resource.assetGeneration ? row : undefined;
  }

  ensure(projectId: ProjectId, resourceId: ResourceId, retry = false): boolean {
    const resource = this.resources.get(projectId, resourceId);
    if (resource === undefined) return false;
    return this.storage.atomic(tx => {
      const row = tx.getResourceContent(projectId, resourceId);
      if (row === undefined || row.source_asset_generation !== resource.assetGeneration
        || (retry && (row.status === "failed" || row.status === "metadata_only"))) {
        tx.bumpCatalogVersion(projectId);
        tx.putResourceContent(pendingContent(projectId, resourceId, resource.assetGeneration));
        return true;
      }
      return false;
    });
  }

  reconcile(): void {
    for (const project of this.projects.list()) {
      for (const resource of this.resources.listByProject(project.id)) {
        this.ensure(project.id, resource.id);
      }
    }
    this.storage.atomic(tx => {
      for (const row of tx.listResourceContent()) {
        const projectId = createProjectId(row.project_id);
        const resourceId = createResourceId(row.resource_id);
        if (this.projects.get(projectId) === undefined) {
          if (!this.storage.recovery.failures.some(failure => failure.kind === "project" && failure.projectId === projectId)) {
            tx.bumpCatalogVersion(projectId);
            tx.deleteResourceContent(projectId, resourceId);
          }
          continue;
        }
        const resource = this.resources.get(projectId, resourceId);
        if (resource === undefined) {
          tx.bumpCatalogVersion(projectId);
          tx.deleteResourceContent(projectId, resourceId);
        } else if (row.status === "processing") {
          tx.bumpCatalogVersion(projectId);
          tx.putResourceContent(pendingContent(projectId, resourceId, resource.assetGeneration));
        } else if (row.source_asset_generation === resource.assetGeneration) {
          prepareContentChunks(tx, row, resource.type);
        }
      }
    });
  }

  pending(): readonly ResourceContentRecord[] {
    return this.storage.atomic(tx => tx.listResourceContent()).filter(row => row.status === "pending" && this.projects.get(createProjectId(row.project_id)) !== undefined);
  }

  indexReadyChunks(): void {
    const rows = this.storage.atomic(tx => tx.listResourceContent());
    for (const row of rows) {
      if (row.status === "ready") this.indexLexical(createProjectId(row.project_id), createResourceId(row.resource_id));
    }
  }

  indexLexical(projectId: ProjectId, resourceId: ResourceId): void {
    const content = this.get(projectId, resourceId);
    if (content?.status !== "ready") return;
    this.storage.atomic(tx => {
      const setId = tx.getChunkSet(currentChunkSource(content));
      if (setId === undefined || tx.hasLexicalIndex(setId)) return;
      tx.indexLexicalSet(setId, tx.listChunkSet(setId));
      tx.bumpCatalogVersion(projectId);
    });
  }

  claim(row: ResourceContentRecord, attemptId: string): boolean {
    return this.storage.atomic(tx => {
      const changed = tx.claimResourceContent(row.project_id, row.resource_id, row.source_asset_generation, attemptId);
      if (changed) tx.bumpCatalogVersion(row.project_id);
      return changed;
    });
  }

  finish(row: ResourceContentRecord, attemptId: string, result: ContentExtraction | ContentError | "shutdown"): boolean {
    return this.storage.atomic(tx => {
      const resource = this.resources.get(createProjectId(row.project_id), createResourceId(row.resource_id));
      if (result !== "shutdown" && resource?.assetGeneration !== row.source_asset_generation) return false;
      const base = pendingContent(row.project_id, row.resource_id, row.source_asset_generation);
      const record: ResourceContentRecord = result === "shutdown" ? base
        : "code" in result ? { ...base, status: "failed", error_code: result.code, error_message: result.message.slice(0, 1000) }
          : result.status === "metadata_only" ? { ...base, status: "metadata_only" }
            : { ...base, status: "ready", body: result.body, page_map_json: JSON.stringify(result.pageMap), extractor_version: result.extractorVersion };
      const changed = tx.finishResourceContent(record, attemptId);
      if (changed) {
        if (resource !== undefined) prepareContentChunks(tx, record, resource.type);
        tx.bumpCatalogVersion(row.project_id);
      }
      return changed;
    });
  }
}

export function pendingContent(projectId: string, resourceId: string, generation: number): ResourceContentRecord {
  return { project_id: projectId, resource_id: resourceId, source_asset_generation: generation, status: "pending",
    body: null, page_map_json: null, extractor_version: null, processing_attempt_id: null, error_code: null,
    error_message: null, updated_at: new Date().toISOString() };
}
