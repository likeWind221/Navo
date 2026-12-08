import type { NodeId, ProjectId, ResourceId } from "../brand/index.js";

export interface ProjectResource {
  readonly id: ResourceId;
  readonly projectId: ProjectId;
  readonly owner: ResourcePrincipal;
  readonly name: string;
  readonly description: string;
  readonly type: string;
  readonly entryRef: string;
  readonly libraryPath: string;
  readonly assetGeneration: number;
  readonly access: ResourceAccess;
  readonly revision: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type ResourcePrincipal =
  | { readonly kind: "user" }
  | { readonly kind: "main" }
  | { readonly kind: "node"; readonly nodeId: NodeId };

export type ResourceAccess =
  | { readonly kind: "private" }
  | { readonly kind: "shared"; readonly nodeIds: readonly NodeId[] }
  | { readonly kind: "public" };

export interface PublishResourceInput {
  readonly operationId?: string;
  readonly projectId: ProjectId;
  readonly owner: ResourcePrincipal;
  readonly sourceRef: string;
  readonly name: string;
  readonly description: string;
  readonly type: string;
}

export interface ResourceMetadataPatch {
  readonly name?: string;
  readonly description?: string;
  readonly type?: string;
}

export interface UpdateResourceInput {
  readonly projectId: ProjectId;
  readonly actor: ResourcePrincipal;
  readonly resourceId: ResourceId;
  readonly expectedRevision: number;
  readonly changes: ResourceMetadataPatch;
}

export interface SetResourceAccessInput {
  readonly projectId: ProjectId;
  readonly actor: ResourcePrincipal;
  readonly resourceId: ResourceId;
  readonly expectedRevision: number;
  readonly access: ResourceAccess;
}

export interface DeleteResourceInput {
  readonly operationId?: string;
  readonly projectId: ProjectId;
  readonly actor: ResourcePrincipal;
  readonly resourceId: ResourceId;
  readonly expectedRevision: number;
}

export interface ResourceEntryTarget {
  readonly resourceId: ResourceId;
  readonly root: string;
  readonly path: string;
}

export interface ReplaceResourceInput extends DeleteResourceInput {
  readonly sourceRef: string;
}
