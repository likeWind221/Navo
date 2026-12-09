import type { ProjectResourceAccessV1, ProjectResourceOwnerV1 } from "../project/wire.js";

export type ResourceFailureCode =
  | "invalid-request"
  | "project-unavailable"
  | "resource-unavailable"
  | "folder-unavailable"
  | "path-conflict"
  | "revision-conflict"
  | "operation-conflict"
  | "query-changed"
  | "search-expired"
  | "search-changed"
  | "internal";

export interface ResourceLibraryInputV1 {
  readonly projectId: string;
  readonly path: string | null;
}

export interface ResourceLibrarySnapshotV1 {
  readonly projectId: string;
  readonly path: string | null;
  readonly directories: readonly ResourceLibraryDirectoryV1[];
  readonly resources: readonly ResourceLibraryItemV1[];
}

export interface ResourceLibraryDirectoryV1 {
  readonly path: string;
  readonly explicit: boolean;
}

export interface ResourceLibraryItemV1 {
  readonly resourceId: string;
  readonly owner: ProjectResourceOwnerV1;
  readonly name: string;
  readonly description: string;
  readonly type: string;
  readonly libraryPath: string;
  readonly access: ProjectResourceAccessV1;
  readonly revision: number;
  readonly assetGeneration: number;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly content: ResourceContentStatusV1 | null;
}

export interface ResourceContentStatusV1 {
  readonly status: "pending" | "processing" | "ready" | "metadata_only" | "failed";
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly updatedAt: string;
}

export interface ResourceFolderCreateInputV1 {
  readonly projectId: string;
  readonly path: string;
}

export interface ResourceFolderOrganizeInputV1 {
  readonly projectId: string;
  readonly path: string;
  readonly targetPath: string;
}

export interface ResourceFolderDeleteInputV1 {
  readonly projectId: string;
  readonly path: string;
  readonly recursive: boolean;
  readonly operationId: string;
}

export interface ResourceFolderDeleteResultV1 {
  readonly status: "confirmation-required" | "deleted" | "partial" | "cancelled";
  readonly deleted: readonly string[];
  readonly failed: readonly { readonly resourceId: string; readonly code: string }[];
}

export interface ResourceUpdateInputV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
  readonly name?: string;
  readonly folder?: string;
  readonly description?: string;
}

export interface ResourceReplaceInputV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
  readonly operationId: string;
  readonly sourcePath: string;
}

export interface ResourceDeleteInputV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
  readonly operationId: string;
}

export interface ResourceDeleteResultV1 {
  readonly resourceId: string;
  readonly deleted: true;
}

export interface UserImportInputV1 {
  readonly projectId: string;
  readonly requestId: string;
  readonly sources: readonly UserImportSourceV1[];
}

export interface UserImportSourceV1 {
  readonly kind: "file" | "directory";
  readonly path: string;
}

export type UserImportItemV1 =
  | { readonly status: "saved"; readonly name: string; readonly relativePath: string;
      readonly resourceId: string; readonly libraryPath: string;
      readonly contentStatus: "pending" | "processing" | "ready" | "metadata_only" | "failed" | null }
  | { readonly status: "failed"; readonly name: string; readonly relativePath: string;
      readonly code: string; readonly message: string }
  | { readonly status: "cancelled"; readonly name: string; readonly relativePath: string };
