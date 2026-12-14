import { ipcMain, session, type BrowserWindow } from "electron";
import { accountPaths, accountRequest, type Action, type Credentials } from "../src/api/accountPaths.js";

export function connectAccount(window: BrowserWindow, page: URL) {
  const cloud = session.fromPartition("persist:navo-cloud");
  const origin = process.env.NAVO_CLOUD_URL || "http://127.0.0.1:8128";
  ipcMain.handle("navo:account", async (event, action: Action, credentials?: Credentials) => {
    const frame = event.senderFrame;
    if (!frame || frame !== window.webContents.mainFrame || !Object.hasOwn(accountPaths, action)
      || typeof action !== "string" || (page.protocol === "file:" ? frame.url !== page.href
        : new URL(frame.url).origin !== page.origin)) throw new Error("Invalid account request");
    const { method, headers, body } = accountRequest(action, credentials);
    const response = await cloud.fetch(new URL(accountPaths[action], origin).href, {
      method, headers, ...(body ? { body } : {}), credentials: "include",
      redirect: "error", signal: AbortSignal.timeout(method === "POST" ? 25000 : 8000),
    });
    const data = await response.json() as Record<string, unknown>;
    await cloud.cookies.flushStore();
    return { status: response.status, data: action === "me" ? data : action === "link" ? { code: data.code }
      : { status: data.status, formFields: data.formFields, detail: data.detail } };
  });
  ipcMain.handle("navo:identity", async (event, command: unknown) => {
    const frame = event.senderFrame;
    if (!frame || frame !== window.webContents.mainFrame || (page.protocol === "file:"
      ? frame.url !== page.href : new URL(frame.url).origin !== page.origin)) throw new Error("Invalid frame");
    const host = new URL(process.env.NAVO_HOST_URL || "http://127.0.0.1:4111");
    if (!["localhost", "127.0.0.1", "[::1]"].includes(host.hostname)) throw new Error("Invalid Host");
    const response = await fetch(new URL("/navo/v1/identity", host), {
      method: "POST", headers: { "Content-Type": "application/json", "X-Navo-Identity": "1" },
      body: JSON.stringify(command), redirect: "error", signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("Host unavailable");
    return response.json();
  });
  window.once("closed", () => {
    ipcMain.removeHandler("navo:account");
    ipcMain.removeHandler("navo:identity");
  });
}
