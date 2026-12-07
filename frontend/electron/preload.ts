import { contextBridge, ipcRenderer } from "electron";
import { createDesktopAgentApi } from "./preload/agent.js";
import { createDesktopProjectApi } from "./preload/project.js";
import { createDesktopResourceApi } from "./preload/resource.js";
import { createDesktopSessionApi } from "./preload/session.js";
import { HTTP_HOST_CONNECTION_CHANNEL } from "../shared/http.js";
import type { HttpHostConnection } from "../shared/http.js";

const desktopApi = Object.freeze({
  platform: process.platform,
  versions: Object.freeze({
    chrome: process.versions.chrome,
    electron: process.versions.electron,
  }),
  agent: createDesktopAgentApi(ipcRenderer),
  project: createDesktopProjectApi(ipcRenderer),
  resource: createDesktopResourceApi(ipcRenderer),
  session: createDesktopSessionApi(ipcRenderer),
  httpConnection: (): Promise<HttpHostConnection> => ipcRenderer.invoke(HTTP_HOST_CONNECTION_CHANNEL),
});

contextBridge.exposeInMainWorld("desktop", desktopApi);
