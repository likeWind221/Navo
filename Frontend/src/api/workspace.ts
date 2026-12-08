import type { LocalPathPicker } from "../workspace/Paths.js";
import { createAgentApi } from "./agent.js";
import { HttpClient } from "../../../Discover/shared/http/client.js";
import { createProjectApi } from "./project.js";
import { createResourceApi } from "./resource.js";
import { createSessionApi } from "./session.js";

export type WorkspaceApi = ReturnType<typeof createWorkspaceApi>;

export function createWorkspaceApi(pick: LocalPathPicker, http = new HttpClient()) {
  return {
    agent: createAgentApi(http),
    project: createProjectApi(http, pick),
    resource: createResourceApi(http, pick),
    session: createSessionApi(http),
  };
}
