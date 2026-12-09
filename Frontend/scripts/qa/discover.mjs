import { chromium, expect } from "@playwright/test";

const target = process.argv[2];
if (!target) throw new Error("Usage: node Frontend/scripts/qa/discover.mjs <local Web URL>");
const browser = await chromium.launch({ channel: process.env.NAVO_QA_BROWSER_CHANNEL });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await verifyDiscover(page, target);
  console.log("Discover Web smoke passed at " + page.url());
} finally {
  await browser.close();
}

async function verifyDiscover(page, url) {
  const oldRequests = [];
  const errors = [];
  const missing = [];
  const feedRequests = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/v1\/(projects|agent|sessions)(\/|$)/u.test(path)) {
      oldRequests.push(request.url());
    }
    if (path.startsWith("/api/v1/feed/")) feedRequests.push(`${request.method()} ${path}`);
  });
  page.on("pageerror", error => errors.push(error.message));
  // 故意制造的 503 会让 Chromium 打一条资源加载错误，这条不算页面错误
  page.on("console", message => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text());
  });
  page.on("response", response => {
    if (response.status() === 404) missing.push(response.url());
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "小红书", level: 1 })).toBeVisible();
  await expect(page.getByText("示例模式", { exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(12);

  // 内容源面板：触发器可折叠，条目可点击
  const sources = page.getByRole("button", { name: "内容源", exact: true });
  await expect(sources).toHaveCSS("appearance", "none");
  await sources.click();
  await expect(page.getByRole("navigation", { name: "内容源列表" })).toBeHidden();
  await sources.click();
  await expect(page.getByRole("button", { name: "小红书", exact: true })).toBeVisible();

  // 搜索 → 单条结果 → 预览弹层 → Esc 关闭并还原焦点
  const search = page.getByRole("textbox", { name: "搜索小红书笔记" });
  await search.fill("口播");
  await search.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);
  const result = page.getByRole("button", { name: /口播写不顺/u });
  await expect(result).toHaveCSS("appearance", "none");
  await result.click();
  await expect(page.getByRole("dialog", { name: /口播写不顺/u })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("小红书 · 示例笔记")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(result).toBeFocused();

  // 空结果 → 缓存
  await search.fill("这条内容不存在");
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
  const cache = page.getByRole("tab", { name: "本地缓存" });
  await expect(cache).toHaveAttribute("aria-selected", "true");
  await cache.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "搜索结果" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();

  // 失败 → 内联告警 → 重试恢复
  await page.route("**/api/v1/feed/search", route => route.fulfill({ status: 503, json: {
    code: "source-unavailable", message: "内容源查询失败。可以重试或查看本地缓存。", details: { retryable: true },
  } }), { times: 1 });
  await search.fill("口播");
  await search.press("Enter");
  await expect(page.getByRole("alert")).toContainText("内容源查询失败");
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
  await page.getByRole("tab", { name: "搜索结果" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(result).toBeVisible();

  // 清空搜索后回到完整列表，排序控件可用
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
  const sort = page.getByRole("combobox", { name: "排序笔记" });
  await expect(sort).toBeVisible();
  await sort.selectOption("author");
  await expect(page.getByRole("article")).toHaveCount(12);

  // 有原文链接的条目：预览里可以复制链接并弹出轻提示
  await page.getByRole("button", { name: /用三个文件夹搭起/u }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "复制链接" }).click();
  await expect(page.getByRole("status")).toContainText(/已复制|复制失败/u);
  await page.keyboard.press("Escape");

  // 字体：OPPO Sans 实际加载并应用，回退栈包含系统中文字体
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      loaded: document.fonts.check('14px "OPPO Sans"'),
      weights: [...document.fonts].map(face => `${face.weight}:${face.status}`).sort(),
      family: getComputedStyle(document.body).fontFamily,
    };
  });
  expect(fonts.loaded).toBe(true);
  expect(fonts.weights).toEqual(["400:loaded", "500:loaded", "700:loaded"]);
  expect(fonts.family).toContain("OPPO Sans");
  expect(fonts.family).toContain("Microsoft YaHei");
  expect(missing).toEqual([]);

  expect(feedRequests).toContain("POST /api/v1/feed/search");
  expect(feedRequests.filter(request => request === "GET /api/v1/feed/cache")).toHaveLength(2);
  expect(oldRequests).toEqual([]);
  expect(errors).toEqual([]);
}
