import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { _electron, chromium } from "@playwright/test";

const frontend = fileURLToPath(new URL("../../../", import.meta.url));
const repo = resolve(frontend, "..");
const electron = createRequire(import.meta.url)("electron");

export async function launch(surface, directory) {
  const env = {
    ...process.env,
    NAVO_REPO_ROOT: repo,
    NAVO_NODE_BIN: process.execPath,
    NAVO_HOME: join(directory, "home"),
    NAVO_HOST_MODE: "mock",
    NAVO_MOCK_LLM_MODE: "f18",
  };
  delete env.ELECTRON_RENDERER_URL;
  delete env.ELECTRON_RUN_AS_NODE;
  if (surface === "Electron") {
    const profile = join(directory, "electron");
    const app = await _electron.launch({ executablePath: electron, args: [".", `--user-data-dir=${profile}`],
      cwd: frontend, env, timeout: 30_000 });
    try {
      const page = await app.firstWindow({ timeout: 30_000 });
      await page.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\//);
      return { page, url: page.url(), close: () => app.close() };
    } catch (error) {
      await app.close();
      throw error;
    }
  }

  const host = startWeb(env);
  let browser;
  try {
    const url = await host.address;
    browser = await chromium.launch({ channel: process.env.NAVO_QA_BROWSER_CHANNEL });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url);
    return { page, url, close: async () => {
      try { await browser.close(); }
      finally { await host.close(url); }
    } };
  } catch (error) {
    try { await browser?.close(); }
    finally { await host.close(); }
    throw error;
  }
}

function startWeb(env) {
  const child = spawn(process.execPath, ["--import", "./Discover/scripts/register.mjs", "Discover/scripts/web/main.ts", "--built", "--port", "0", "--no-open"], {
    cwd: repo, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
  });
  const closed = new Promise(done => child.once("close", done));
  let stderr = "";
  child.stderr.setEncoding("utf8").on("data", line => { stderr = (stderr + line).slice(-4000); });
  const lines = createInterface({ input: child.stdout });
  const address = new Promise((done, fail) => {
    const timer = setTimeout(() => finish(new Error(`Web Host did not start. ${stderr}`)), 25_000);
    const onClose = () => finish(new Error(`Web Host exited before publishing an address. ${stderr}`));
    function finish(error, url) {
      clearTimeout(timer);
      child.off("close", onClose);
      lines.close();
      if (error) fail(error);
      else done(url);
    }
    child.once("close", onClose);
    child.once("error", finish);
    lines.on("line", line => {
      const match = /^Navo Web  (http:\/\/127\.0\.0\.1:\d+\/)$/u.exec(line);
      if (match) finish(null, match[1]);
    });
  });
  return { address, close: async url => {
    const deadline = setTimeout(() => child.kill(), 5_000);
    try {
      if (!url) child.kill();
      else {
        const endpoint = new URL("/api/v1/local/shutdown", url);
        const reply = await fetch(endpoint, { method: "POST", headers: { Origin: endpoint.origin },
          signal: AbortSignal.timeout(2_000) }).catch(() => undefined);
        if (!reply?.ok) child.kill();
        await reply?.body?.cancel();
      }
      await closed;
    } finally {
      clearTimeout(deadline);
    }
  } };
}
