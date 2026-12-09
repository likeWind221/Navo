import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, chromium, expect } from "@playwright/test";

const target = process.argv[2];
if (!target) throw new Error("Usage: node Frontend/scripts/qa/discover.mjs <local Web URL | --electron> [expected reused URL]");
if (target === "--electron") {
  const profile = await mkdtemp(join(tmpdir(), "navo-electron-qa-"));
  try {
    const frontend = resolve(import.meta.dirname, "../..");
    const executablePath = createRequire(import.meta.url)("electron");
    const env = { ...process.env, NAVO_NODE_BIN: process.execPath };
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.ELECTRON_RENDERER_URL;
    const app = await _electron.launch({
      executablePath,
      args: [".", "--user-data-dir=" + profile],
      cwd: frontend,
      env,
    });
    try {
      const page = await app.firstWindow();
      await page.waitForURL(/^http:\/\/127\.0\.0\.1:\d+\/$/u);
      const expected = process.argv[3];
      if (expected) expect(page.url()).toBe(expected);
      await verifyDiscover(page);
      console.log("Discover Electron smoke passed at " + page.url());
    } finally {
      await app.close();
    }
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
} else {
  const browser = await chromium.launch({ channel: process.env.NAVO_QA_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await verifyDiscover(page, target);
    console.log("Discover Web smoke passed at " + page.url());
  } finally {
    await browser.close();
  }
}

async function verifyDiscover(page, url) {
  const oldRequests = [];
  const errors = [];
  const feedRequests = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/v1\/(projects|agent|sessions)(\/|$)/u.test(path)) {
      oldRequests.push(request.url());
    }
    if (path.startsWith("/api/v1/feed/")) feedRequests.push(`${request.method()} ${path}`);
  });
  page.on("pageerror", error => errors.push(error.message));
  if (url) await page.goto(url);
  await expect(page.getByRole("heading", { name: "小红书", level: 1 })).toBeVisible();
  await expect(page.getByText("示例模式", { exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(6);

  const sources = page.getByRole("button", { name: "内容源", exact: true });
  await expect(sources).toHaveCSS("appearance", "none");
  await sources.click();
  await expect(page.getByRole("navigation", { name: "内容源列表" })).toBeHidden();
  await sources.click();
  await expect(page.getByRole("button", { name: "小红书", exact: true })).toBeVisible();

  const search = page.getByRole("textbox", { name: "搜索小红书笔记" });
  await search.fill("AI 视频");
  await search.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);
  const result = page.getByRole("button", { name: /实测 3 款 AI 视频工具/u });
  await expect(result).toHaveCSS("appearance", "none");
  await result.click();
  await expect(page.getByRole("dialog", { name: /实测 3 款 AI 视频工具/u })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("小红书 · 示例笔记")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(result).toBeFocused();

  await search.fill("这条内容不存在");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expect(page.getByRole("article")).toHaveCount(6);
  const cache = page.getByRole("tab", { name: "本地缓存" });
  await expect(cache).toHaveAttribute("aria-selected", "true");
  await cache.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "搜索结果" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();

  await page.route("**/api/v1/feed/search", route => route.fulfill({ status: 503, json: {
    code: "source-unavailable", message: "内容源查询失败。可以重试或查看本地缓存。", details: { retryable: true },
  } }), { times: 1 });
  await search.fill("AI 视频");
  await search.press("Enter");
  await expect(page.getByRole("alert")).toContainText("内容源查询失败");
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expect(page.getByRole("article")).toHaveCount(6);
  await page.getByRole("tab", { name: "搜索结果" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(result).toBeVisible();

  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("article")).toHaveCount(6);
  expect(feedRequests).toContain("POST /api/v1/feed/search");
  expect(feedRequests.filter(request => request === "GET /api/v1/feed/cache")).toHaveLength(2);
  expect(oldRequests).toEqual([]);
  expect(errors).toEqual([]);
}
