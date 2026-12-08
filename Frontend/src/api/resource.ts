import type {
  ResourceDeleteResultV1, ResourceFolderDeleteResultV1, ResourceLibraryDirectoryV1, ResourceLibraryItemV1,
  ResourceLibrarySnapshotV1, ResourceLibraryInputV1, UserImportInputV1, UserImportItemV1,
} from "../../../Discover/shared/http/resource.js";
import type { ResourceApi, ResourceEvent, ResourceFailure } from "../../shared/resource.js";
import { isResourceFailureCode } from "../../shared/resource.js";
import type { LocalPathPicker } from "../workspace/Paths.js";
import { HttpClient, jsonBody, projectPath, requestFailure, result } from "../../../Discover/shared/http/client.js";
import { Operations, Updates } from "./operations.js";

export function createResourceApi(http: HttpClient, pick: LocalPathPicker): ResourceApi {
  const operations = new Operations();
  const updates = new Updates<ResourceEvent>();
  const call = <T,>(path: string, input?: RequestInit) => result(http.json<T>(path, input), resourceFailure);
  return {
    browse: input => call<ResourceLibrarySnapshotV1>(resourcePath(input.projectId)
      + (input.path === null ? "" : "?" + new URLSearchParams({ path: input.path }))),
    createFolder: input => call<ResourceLibraryDirectoryV1>(resourcePath(input.projectId) + "/folders", jsonBody(input)),
    organizeFolder: input => call<ResourceLibraryDirectoryV1>(resourcePath(input.projectId) + "/folders/move", jsonBody(input)),
    deleteFolder: input => tracked<ResourceFolderDeleteResultV1>(input.operationId, resourcePath(input.projectId) + "/folders/delete", input),
    update: input => call<ResourceLibraryItemV1>(resourcePath(input.projectId, input.resourceId), jsonBody(input, "PATCH")),
    replace: input => tracked<ResourceLibraryItemV1>(input.operationId, resourcePath(input.projectId, input.resourceId) + "/replace", input),
    delete: input => tracked<ResourceDeleteResultV1>(input.operationId, resourcePath(input.projectId, input.resourceId) + "/delete", input),
    async startImport(input) {
      if (!operations.start(input.requestId, signal => importResources(input, signal))) {
        return { type: "failed", failure: { code: "operation-conflict", message: "导入已经在运行。" } };
      }
      return { type: "ok", value: { subscriptionId: input.requestId } };
    },
    async startFollow(input) {
      const subscriptionId = crypto.randomUUID();
      operations.start(subscriptionId, signal => observe(input, subscriptionId, signal));
      return { type: "ok", value: { subscriptionId } };
    },
    async cancel(id) { operations.cancel(id); return { type: "ok", value: null }; },
    async chooseFiles() { return { type: "ok", value: (await pick("files")).map(path => ({ kind: "file", path })) }; },
    async chooseDirectory() { return { type: "ok", value: (await pick("directory")).map(path => ({ kind: "directory", path })) }; },
    async chooseReplacement() { return { type: "ok", value: (await pick("replacement"))[0] ?? null }; },
    onEvent: updates.subscribe,
  };

  function tracked<T>(id: string, path: string, body: unknown): ReturnType<typeof call<T>> {
    return new Promise(resolve => {
      if (!operations.start(id, async signal => resolve(await call<T>(path, jsonBody(body, "POST", signal))))) {
        resolve({ type: "failed", failure: { code: "operation-conflict", message: "资料操作已经在运行。" } });
      }
    });
  }

  async function importResources(input: UserImportInputV1, signal: AbortSignal): Promise<void> {
    const subscriptionId = input.requestId;
    try {
      for await (const { data: item } of http.events<UserImportItemV1>(resourcePath(input.projectId) + "/imports", jsonBody(input, "POST", signal))) {
        updates.publish({ type: "import-item", subscriptionId, item });
      }
      updates.publish({ type: "stream-complete", subscriptionId, status: signal.aborted ? "cancelled" : "completed" });
    } catch (error) {
      if (signal.aborted) updates.publish({ type: "stream-complete", subscriptionId, status: "cancelled" });
      else updates.publish({ type: "stream-error", subscriptionId, failure: resourceFailure(error) });
    }
  }

  async function observe(input: ResourceLibraryInputV1, subscriptionId: string, signal: AbortSignal): Promise<void> {
    try {
      for await (const { data: snapshot } of http.events<ResourceLibrarySnapshotV1>(resourcePath(input.projectId) + "/events", jsonBody(input, "POST", signal))) {
        if (snapshot.projectId === input.projectId && snapshot.path === input.path) {
          updates.publish({ type: "library-snapshot", subscriptionId, snapshot });
        }
      }
      throw new Error("Resource event stream closed.");
    } catch (error) {
      if (!signal.aborted) updates.publish({ type: "stream-error", subscriptionId, failure: resourceFailure(error) });
    }
  }
}

function resourcePath(projectId: string, resourceId?: string): string {
  return projectPath(projectId) + "/resources" + (resourceId === undefined ? "" : "/" + encodeURIComponent(resourceId));
}

function resourceFailure(error: unknown): ResourceFailure {
  const { code, message } = requestFailure(error);
  const type = isResourceFailureCode(code) || code === "cancelled" || code === "invalid-output" || code === "host-unavailable"
    ? code : code === "invalid-request" ? "invalid-input" : "internal";
  return { code: type, message };
}
