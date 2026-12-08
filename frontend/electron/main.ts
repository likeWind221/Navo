import { app, BrowserWindow, shell } from "electron";
import { externalHref } from "../shared/link.js";
import { launchWorkspace } from "./host/window.js";

function createWindow(url: string): void {
  const origin = new URL(url).origin;
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: "#f4f1ea",
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  window.on("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    const href = externalHref(url);
    if (href !== null) void shell.openExternal(href).catch(error => console.error("[external-link]", error));
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, destination) => {
    if (new URL(destination).origin !== origin) event.preventDefault();
  });
  void window.loadURL(url).catch(error => {
    console.error("[electron-main] Could not load Navo workspace.", error);
    app.quit();
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  let workspace: ReturnType<typeof launchWorkspace> | undefined;
  let closing = false;
  app.on("second-instance", () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  void app.whenReady().then(async () => {
    workspace = launchWorkspace(app.getAppPath(), process.env.ELECTRON_RENDERER_URL === undefined);
    const url = await workspace.address;
    if (closing) return;
    createWindow(url);
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(url);
    });
  }).catch(error => {
    console.error("[electron-main] Navo Host could not start.", error);
    app.quit();
  });
  app.on("before-quit", event => {
    if (closing || workspace === undefined) return;
    event.preventDefault();
    closing = true;
    void workspace.close().catch(error => console.error("[electron-main] Host shutdown failed.", error))
      .finally(() => app.quit());
  });
  app.on("window-all-closed", () => app.quit());
}
