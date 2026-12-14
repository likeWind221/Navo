import { contextBridge, ipcRenderer } from "electron";
import type { Action, Credentials } from "../src/api/accountPaths.js";

contextBridge.exposeInMainWorld("navoAccount", (action: Action, credentials?: Credentials) =>
  ipcRenderer.invoke("navo:account", action, credentials));

contextBridge.exposeInMainWorld("navoIdentity", (command: unknown) =>
  ipcRenderer.invoke("navo:identity", command));
