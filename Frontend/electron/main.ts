import { app, BrowserWindow, shell } from "electron";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { externalHref } from "../src/link.js";

function createWindow(page: URL): void {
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
    const next = new URL(destination);
    if (page.protocol === "file:" ? next.href !== page.href : next.origin !== page.origin) {
      event.preventDefault();
    }
  });
  void window.loadURL(page.href).catch(error => {
    console.error("[electron-main] Could not load the Navo frontend.", error);
    app.quit();
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  void app.whenReady().then(() => {
    const developmentUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
    const page = developmentUrl === undefined
      ? pathToFileURL(resolve(import.meta.dirname, "../renderer/index.html"))
      : new URL(developmentUrl);
    createWindow(page);
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(page);
    });
  }).catch(error => {
    console.error("[electron-main] Navo could not open its window.", error);
    app.quit();
  });
  app.on("window-all-closed", () => app.quit());
}
