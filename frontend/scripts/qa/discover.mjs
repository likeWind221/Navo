import { chromium, expect } from "@playwright/test";

const url = process.argv[2];
if (!url) throw new Error("Usage: node frontend/scripts/qa/discover.mjs <local Web URL>");

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const oldRequests = [];
  const errors = [];
  page.on("request", request => {
    if (/^\/api\/v1\/(projects|agent|sessions)(\/|$)/u.test(new URL(request.url()).pathname)) {
      oldRequests.push(request.url());
    }
  });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "小红书", level: 1 })).toBeVisible();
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
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(result).toBeFocused();

  await search.fill("这条内容不存在");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  const cache = page.getByRole("tab", { name: "本地缓存" });
  await expect(cache).toHaveAttribute("aria-selected", "true");
  await cache.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "搜索结果" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("article")).toHaveCount(6);
  expect(oldRequests).toEqual([]);
  expect(errors).toEqual([]);
  console.log("Discover Web smoke passed.");
} finally {
  await browser.close();
}
