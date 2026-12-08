import type {
  ResourceDeleteInputV1,
  ResourceDeleteResultV1,
  ResourceFailureCode,
  ResourceFolderCreateInputV1,
  ResourceFolderDeleteInputV1,
  ResourceFolderDeleteResultV1,
  ResourceFolderOrganizeInputV1,
  ResourceLibraryDirectoryV1,
  ResourceLibraryInputV1,
  ResourceLibraryItemV1,
  ResourceLibrarySnapshotV1,
  ResourceReplaceInputV1,
  ResourceUpdateInputV1,
  UserImportInputV1,
  UserImportItemV1,
  UserImportSourceV1,
} from "../../Discover/shared/http/resource.js";

export interface ResourceApi {
  browse(input: ResourceLibraryInputV1): Promise<ResourceResult<ResourceLibrarySnapshotV1>>;
  createFolder(input: ResourceFolderCreateInputV1): Promise<ResourceResult<ResourceLibraryDirectoryV1>>;
  organizeFolder(input: ResourceFolderOrganizeInputV1): Promise<ResourceResult<ResourceLibraryDirectoryV1>>;
  deleteFolder(input: ResourceFolderDeleteInputV1): Promise<ResourceResult<ResourceFolderDeleteResultV1>>;
  update(input: ResourceUpdateInputV1): Promise<ResourceResult<ResourceLibraryItemV1>>;
  replace(input: ResourceReplaceInputV1): Promise<ResourceResult<ResourceLibraryItemV1>>;
  delete(input: ResourceDeleteInputV1): Promise<ResourceResult<ResourceDeleteResultV1>>;
  startImport(input: UserImportInputV1): Promise<ResourceResult<ResourceStreamHandle>>;
  startFollow(input: ResourceLibraryInputV1): Promise<ResourceResult<ResourceStreamHandle>>;
  cancel(operationId: string): Promise<ResourceResult<null>>;
  chooseFiles(): Promise<ResourceResult<readonly UserImportSourceV1[]>>;
  chooseDirectory(): Promise<ResourceResult<readonly UserImportSourceV1[]>>;
  chooseReplacement(): Promise<ResourceResult<string | null>>;
  onEvent(listener: ResourceEventListener): () => void;
}

export interface ResourceStreamHandle {
  readonly subscriptionId: string;
}

export type ResourceResult<T> =
  | { readonly type: "ok"; readonly value: T }
  | { readonly type: "failed"; readonly failure: ResourceFailure };

export interface ResourceFailure {
  readonly code: ResourceClientFailureCode;
  readonly message: string;
}

export type ResourceClientFailureCode = ResourceFailureCode
  | "cancelled"
  | "host-unavailable"
  | "invalid-input"
  | "invalid-output"
  | "bridge-closed";

export type ResourceEventListener = (event: ResourceEvent) => void;

export type ResourceEvent =
  | { readonly type: "import-item"; readonly subscriptionId: string; readonly item: UserImportItemV1 }
  | { readonly type: "library-snapshot"; readonly subscriptionId: string; readonly snapshot: ResourceLibrarySnapshotV1 }
  | { readonly type: "stream-complete"; readonly subscriptionId: string; readonly status: "completed" | "cancelled" }
  | { readonly type: "stream-error"; readonly subscriptionId: string; readonly failure: ResourceFailure };

const RESOURCE_FAILURE_CODES: readonly ResourceFailureCode[] = [
  "invalid-request", "project-unavailable", "resource-unavailable", "folder-unavailable",
  "path-conflict", "revision-conflict", "operation-conflict", "internal",
];

export function isResourceFailureCode(value: unknown): value is ResourceFailureCode {
  return (RESOURCE_FAILURE_CODES as readonly unknown[]).includes(value);
}
