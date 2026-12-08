const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { mkdir, mkdtemp, rm, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { createInterface } = require("node:readline");
const { setTimeout: delay } = require("node:timers/promises");

const repo = resolve(__dirname, "../../..");

app.whenReady().then(async () => {
  const temporary = await mkdtemp(join(tmpdir(), "navo-http-qa-"));
  const home = join(temporary, "home");
  const workspace = join(temporary, "workspace");
  const source = join(temporary, "fixture.md");
  await Promise.all([mkdir(home), mkdir(workspace), writeFile(source, "# Fixture\n\nHTTP lifecycle orbitleaf.\n")]);
  const child = spawn(process.env.NAVO_NODE_BIN || "node", ["--import", "./Discover/scripts/register.mjs", "Discover/scripts/web/main.ts", "--built", "--port", "0", "--no-open"], {
    cwd: repo, windowsHide: true, env: { ...process.env, NAVO_HOME: home, NAVO_HOST_MODE: "mock", NAVO_MOCK_LLM_MODE: "completed" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const closed = new Promise(done => child.once("close", done));
  child.stderr.pipe(process.stderr);
  let url;
  let window;
  try {
    url = await ready(child);
    window = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    const run = source => window.webContents.executeJavaScript(source);
    await window.loadURL(url);
    await waitFor(() => run('Boolean(document.querySelector("#chat-input"))'), "chat input");
    assert.equal(await run('typeof window.desktop'), "undefined");
    await run(`(() => {
      const input = document.querySelector("#chat-input");
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(input, "HTTP smoke turn");
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    })()`);
    await waitFor(() => run('!document.querySelector(\'[aria-label="发送消息"]\').disabled'), "send button");
    await run('document.querySelector(\'[aria-label="发送消息"]\').click()');
    assert(await waitFor(() => run('document.querySelector(\'[aria-label="Agent 对话工作区"]\').textContent.includes("mock")'), "streamed reply"));

    const click = label => run(`Array.from(document.querySelectorAll("button")).find(button =>
      button.textContent.trim() === ${JSON.stringify(label)}).click()`);
    const enter = (selector, value) => run(`(() => {
      const field = document.querySelector(${JSON.stringify(selector)});
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, ${JSON.stringify(value)});
      field.dispatchEvent(new InputEvent("input", { bubbles: true }));
    })()`);
    await click("项目");
    await click("新增项目");
    await waitFor(() => run('Boolean(document.querySelector(\'dialog[open] input[name="name"]\'))'), "project dialog");
    await enter('dialog[open] input[name="name"]', "HTTP Smoke");
    await click("选择目录");
    await waitFor(() => run('Boolean(document.querySelector(\'dialog[open] input:not([name])\'))'), "shared path dialog");
    await enter('dialog[open] input:not([name])', workspace);
    await click("确定");
    await waitFor(() => run('document.querySelector("dialog[open] code")?.textContent !== "尚未选择"'), "workspace path");
    await click("创建项目");
    await waitFor(() => run('Boolean(document.querySelector(\'[aria-label="项目 HTTP Smoke"]\'))'), "created project");
    assert.equal(await run('fetch("/api/v1/local/workspace", { method: "POST" }).then(reply => reply.status)'), 404);

    const receipt = await run(`(async () => {
      const api = "/api/v1";
      const json = async (endpoint, payload) => {
        const response = await fetch(api + endpoint, payload === undefined ? {} : {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(endpoint + " " + response.status + ": " + await response.text());
        return response.json();
      };
      const { projects } = await json("/projects");
      const project = projects.find(entry => entry.name === "HTTP Smoke");
      if (!project) throw new Error("UI-created project missing.");
      const resources = "/projects/" + project.projectId + "/resources";
      const upload = await fetch(api + resources + "/imports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: crypto.randomUUID(), sources: [{ kind: "file", path: ${JSON.stringify(source)} }] }),
      });
      if (!upload.ok) throw new Error("Import failed: " + upload.status + " " + await upload.text());
      const imported = await upload.text();
      if (!imported.includes('"status":"saved"')) throw new Error("No saved import: " + imported);
      const library = await json(resources);
      if (!library.resources.some(item => item.name === "fixture.md")) throw new Error("Imported fixture missing.");
      let results = [];
      for (let attempt = 0; attempt < 60 && results.length === 0; attempt++) {
        const search = await json(resources + "/search", { query: "orbitleaf", folder: null, limit: 10, offset: 0 });
        results = search.results;
        if (results.length === 0) await new Promise(done => setTimeout(done, 100));
      }
      if (!results.some(item => item.name === "fixture.md")) throw new Error("Search did not return the imported fixture.");
      return { projectId: project.projectId, resources: library.resources.length, matches: results.length };
    })()`);
    await window.loadURL(url + "?project=" + encodeURIComponent(receipt.projectId));
    await waitFor(() => run('Boolean(document.querySelector(\'[aria-label="项目 HTTP Smoke"]\'))'), "project deep link");
    console.log(JSON.stringify({ workspace: "shared-http", ordinaryTurn: "completed", project: "opened",
      imported: receipt.resources, matches: receipt.matches }));
  } finally {
    window?.destroy();
    const deadline = setTimeout(() => child.kill(), 5_000);
    try {
      if (url === undefined) child.kill();
      else {
        const endpoint = new URL("/api/v1/local/shutdown", url);
        await fetch(endpoint, { method: "POST", headers: { Origin: endpoint.origin }, signal: AbortSignal.timeout(2_000) })
          .catch(() => child.kill());
      }
      await closed;
    } finally {
      clearTimeout(deadline);
      if (dirname(temporary) === resolve(tmpdir()) && temporary.startsWith(join(tmpdir(), "navo-http-qa-"))) {
        await rm(temporary, { recursive: true, force: true });
      }
    }
  }
}).then(() => app.exit(0)).catch(error => { console.error(error); app.exit(1); });

function ready(child) {
  return new Promise((done, fail) => {
    const lines = createInterface({ input: child.stdout });
    const timeout = setTimeout(() => finish(new Error("Navo Web did not provide a URL.")), 30_000);
    const exit = () => finish(new Error("Navo Web exited before providing a URL."));
    const line = value => {
      const match = /^Navo Web  (http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/)$/u.exec(value);
      if (match !== null) finish(null, match[1]);
    };
    child.once("error", finish);
    child.once("close", exit);
    lines.on("line", line);
    function finish(error, url) {
      clearTimeout(timeout);
      child.off("error", finish);
      child.off("close", exit);
      lines.off("line", line);
      lines.close();
      if (error) fail(error);
      else done(url);
    }
  });
}

async function waitFor(predicate, name) {
  for (let i = 0; i < 120; i++) {
    if (await predicate()) return true;
    await delay(100);
  }
  throw new Error("Timed out waiting for " + name + ".");
}
