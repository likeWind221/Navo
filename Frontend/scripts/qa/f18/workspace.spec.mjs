import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { launch } from "./launch.mjs";

const reason = "F18 verified the submitted resource";
const waiting = "F18 run waiting for cancellation";

for (const surface of ["Web", "Electron"]) {
  test(`${surface} delivers, reviews, reconnects and cancels through the workspace`, async ({}, info) => {
    const directory = await mkdtemp(join(tmpdir(), "navo-f18-"));
    const workspace = join(directory, "workspace");
    const source = join(directory, "fixture.md");
    const name = `F18 ${surface}`;
    let client;
    try {
      await Promise.all([mkdir(workspace), mkdir(join(directory, "home")),
        writeFile(source, "# Reference\n\nF18 searchable orbitleaf evidence.\n")]);
      await writeFile(join(workspace, "report.md"), "# Deliverable\n\nF18 checked the project route.\n");
      client = await launch(surface, directory);
      const page = client.page;
      let projectId;

      await test.step("Send an ordinary turn and create a project", async () => {
        const ordinary = page.getByRole("region", { name: "Agent 对话工作区" });
        await send(ordinary, "F18 ordinary smoke");
        await expect(ordinary.getByText("mock", { exact: true })).toBeVisible();

        await page.getByRole("button", { name: "项目", exact: true }).click();
        await page.getByRole("button", { name: "新增项目" }).click();
        const create = page.getByRole("dialog", { name: "新建项目" });
        await create.getByLabel("项目名称").fill(name);
        await create.getByLabel("项目目标（可选）").fill("Deliver and review a reproducible F18 report");
        await create.getByRole("button", { name: "选择目录" }).click();
        await choosePath(page, "选择项目工作目录", workspace);
        const creation = page.waitForResponse(response => response.request().method() === "POST"
          && new URL(response.url()).pathname === "/api/v1/projects");
        await create.getByRole("button", { name: "创建项目" }).click();
        const response = await creation;
        expect(response.ok()).toBe(true);
        ({ projectId } = await response.json());
        expect(projectId).toBeTruthy();
        await expect(page.getByRole("heading", { name })).toBeVisible();
      });

      const projectPath = `/api/v1/projects/${encodeURIComponent(projectId)}`;
      await test.step("Plan in Main, submit a Node deliverable and approve it", async () => {
        await send(page.getByRole("region", { name: "Main 项目对话" }), "Create the F18 roadmap");
        await expect(node(page, "a")).toHaveAccessibleName(/可执行/);
        await expect(node(page, "b")).toHaveAccessibleName(/待解锁/);
        await node(page, "a").click();
        await send(page.getByRole("region", { name: "Node 项目对话" }), "Register report.md and submit for review");
        const submission = page.getByRole("region", { name: "作业单" });
        await expect(submission).toContainText("F18 report is ready for review");
        const artifact = submission.locator("code");
        await expect(artifact).toHaveCount(1);
        const resourceId = await artifact.textContent();
        expect(resourceId?.trim()).toBeTruthy();

        const review = page.getByRole("region", { name: "验收操作" });
        await review.getByRole("button", { name: "确认完成" }).click();
        await review.getByLabel("验收理由（必填）").fill(reason);
        await review.locator('button[type="submit"]').click();
        await expect(node(page, "a")).toHaveAccessibleName(/已完成/);
        await expect(node(page, "b")).toHaveAccessibleName(/可执行/);
        const project = await getJson(page, projectPath);
        const reviewed = project.roadmap.nodes.find(item => item.title === "Step a");
        expect(reviewed).toMatchObject({ confirmation: { confirmedBy: "human", reason },
          submission: { resourceIds: [resourceId] } });
      });

      await test.step("Import a file through the library UI and check the search API", async () => {
        await page.getByRole("button", { name: "打开资料库" }).click();
        const library = page.getByRole("dialog", { name: "资料库", exact: true });
        await library.getByRole("button", { name: "导入文件" }).click();
        await choosePath(page, "选择资料文件", source);
        const file = library.getByRole("button", { name: /fixture\.md/ });
        await expect(file).toContainText("正文就绪");
        await file.click();
        await expect(library.getByLabel("资料信息：fixture.md")).toContainText("正文就绪");
        const origin = new URL(page.url()).origin;
        const search = await page.request.post(`${origin}${projectPath}/resources/search`, {
          headers: { Origin: origin }, data: { query: "orbitleaf", folder: null, limit: 5, offset: 0 },
        });
        expect(search.ok()).toBe(true);
        expect((await search.json()).results).toEqual(expect.arrayContaining([expect.objectContaining({ name: "fixture.md" })]));
        await library.getByRole("button", { name: "关闭资料库" }).click();
      });

      let runId;
      await test.step("Reload into the same Node run and stop it", async () => {
        await node(page, "b").click();
        const creation = page.waitForResponse(response => response.request().method() === "POST"
          && /\/nodes\/[^/]+\/runs$/.test(new URL(response.url()).pathname));
        await send(page.getByRole("region", { name: "Node 项目对话" }), "Wait until cancelled");
        const response = await creation;
        expect(response.status()).toBe(202);
        ({ runId } = await response.json());
        expect(runId).toBeTruthy();
        await expect(page.getByText(waiting, { exact: true })).toBeVisible();
        const runPath = `/api/v1/runs/${encodeURIComponent(runId)}`;
        await page.reload();
        await openProject(page, name);
        await node(page, "b").click();
        await expect(page.getByRole("button", { name: "停止生成" })).toBeEnabled();
        await expect(page.getByText(waiting, { exact: true })).toBeVisible();
        expect(await getJson(page, runPath)).toMatchObject({ runId, status: "running" });
        const cancelled = page.waitForResponse(reply => new URL(reply.url()).pathname === `${runPath}/cancel`);
        await page.getByRole("button", { name: "停止生成" }).click();
        expect((await cancelled).ok()).toBe(true);
        await expect(page.getByText("已停止生成", { exact: true })).toBeVisible();
        await expect.poll(async () => (await getJson(page, runPath)).status).toBe("cancelled");
        await info.attach("run", { body: JSON.stringify({ projectId, runId, status: "cancelled" }), contentType: "application/json" });
      });

      await test.step("Shut down with work in flight and reopen persisted results", async () => {
        const creation = page.waitForResponse(response => response.request().method() === "POST"
          && /\/nodes\/[^/]+\/runs$/.test(new URL(response.url()).pathname));
        await send(page.getByRole("region", { name: "Node 项目对话" }), "Wait until Host shutdown");
        const response = await creation;
        expect(response.status()).toBe(202);
        const { runId: closingRun } = await response.json();
        expect(closingRun).toBeTruthy();
        expect(closingRun).not.toBe(runId);
        const closingPath = `/api/v1/runs/${encodeURIComponent(closingRun)}`;
        await expect.poll(async () => (await getJson(page, closingPath)).output).toContain(waiting);
        const previousUrl = client.url;
        await client.close();
        client = undefined;
        await expect.poll(async () => {
          const response = await fetch(previousUrl, { signal: AbortSignal.timeout(500) }).catch(() => undefined);
          await response?.body?.cancel();
          return response === undefined;
        }).toBe(true);
        client = await launch(surface, directory);
        const reopened = client.page;
        await openProject(reopened, name);
        await expect(node(reopened, "a")).toHaveAccessibleName(/已完成/);
        const project = await getJson(reopened, projectPath);
        expect(project.roadmap.nodes.find(item => item.title === "Step a").confirmation).toMatchObject({ reason });
        expect(await getJson(reopened, `/api/v1/runs/${encodeURIComponent(runId)}`)).toMatchObject({ runId, status: "cancelled" });
        const stopped = await getJson(reopened, closingPath);
        expect(stopped).toMatchObject({ runId: closingRun, status: "cancelled" });
        await reopened.getByRole("button", { name: "打开资料库" }).click();
        await expect(reopened.getByRole("button", { name: /fixture\.md/ })).toContainText("正文就绪");
        await info.attach("shutdown-run", { body: JSON.stringify({ runId: closingRun, status: stopped.status }), contentType: "application/json" });
      });
    } catch (error) {
      if (client && !client.page.isClosed()) {
        await client.page.screenshot({ path: info.outputPath("failure.png"), timeout: 5_000 }).catch(() => undefined);
      }
      throw error;
    } finally {
      try { await client?.close(); }
      finally { await rm(directory, { force: true, recursive: true, maxRetries: 4, retryDelay: 150 }); }
    }
  });
}

function node(page, key) {
  return page.getByRole("button", { name: new RegExp(`^Step ${key}，`) });
}

async function send(conversation, text) {
  await conversation.getByRole("textbox").fill(text);
  await conversation.getByRole("button", { name: "发送消息" }).click();
}

async function choosePath(page, title, path) {
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.getByRole("textbox").fill(path);
  await dialog.getByRole("button", { name: "确定", exact: true }).click();
}

async function openProject(page, name) {
  await page.getByRole("button", { name: "项目", exact: true }).click();
  await page.getByRole("navigation", { name: "项目列表" }).getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function getJson(page, path) {
  const response = await page.request.get(new URL(path, page.url()).href);
  expect(response.ok()).toBe(true);
  return response.json();
}
