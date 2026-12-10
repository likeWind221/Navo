import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const target = process.argv[2];
if (!target) throw new Error("Usage: node Frontend/scripts/qa/discover.mjs <local Web URL>");

const shotDir = fileURLToPath(new URL("../../qa-output/design/", import.meta.url));
mkdirSync(shotDir, { recursive: true });
const shot = name => fileURLToPath(new URL(name, new URL("../../qa-output/design/", import.meta.url)));

const browser = await chromium.launch({ channel: process.env.NAVO_QA_BROWSER_CHANNEL });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await verifyDiscover(page, target);
  console.log("Discover Web smoke passed at " + page.url());
  console.log("Screenshots: " + shotDir);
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

  const rail = page.getByRole("complementary", { name: "内容源" });
  const search = page.getByRole("searchbox", { name: "搜索小红书笔记" });

  // 头部只剩来源标 + 大字标题 + 居中搜索：旧的控制项全部消失
  await expect(page.getByRole("heading", { name: "小红书", level: 1 })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByText("示例模式", { exact: true })).toHaveCount(0);
  await expect(page.getByText("从一个关键词开始，把值得回看的笔记留在本地。")).toHaveCount(0);
  // 条数只留给读屏器的实时区域，视觉上收缩成 1px，不再占版面
  const srCount = await page.getByText(/条示例笔记/u).evaluate(node => {
    const box = node.getBoundingClientRect();
    return { width: box.width, height: box.height, clip: getComputedStyle(node).clipPath };
  });
  expect(srCount.width).toBeLessThan(2);
  expect(srCount.height).toBeLessThan(2);
  expect(srCount.clip).toContain("inset(50%)");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "工作流", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "本地缓存", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: shot("r2-01-open.png") });

  // 搜索框在内容区里、宽度落在 560–720 之间、左侧没有放大镜图标
  const searchBox = await page.locator("form[role=search]").boundingBox();
  expect(searchBox?.width ?? 0).toBeGreaterThanOrEqual(560);
  expect(searchBox?.width ?? 0).toBeLessThanOrEqual(720);
  const searchLeftEdge = await page.locator("form[role=search]").evaluate(form => {
    const input = form.querySelector("input");
    return { firstChildTag: form.firstElementChild?.tagName ?? "", inputLeft: input?.getBoundingClientRect().left ?? 0,
      formLeft: form.getBoundingClientRect().left };
  });
  expect(searchLeftEdge.firstChildTag).toBe("INPUT");
  expect(searchLeftEdge.inputLeft - searchLeftEdge.formLeft).toBeLessThan(30);
  // 水平居中：左右留白差不超过 2px
  const centering = await page.locator("form[role=search]").evaluate(form => {
    const card = form.closest("main").getBoundingClientRect();
    const box = form.getBoundingClientRect();
    return Math.abs((box.left - card.left) - (card.right - box.right));
  });
  expect(centering).toBeLessThan(2);

  // 侧栏收起态：窄轨道、圆角方形图标按钮、无横向滚动条、可再展开
  const railBox = await page.evaluate(() => {
    const aside = document.querySelector("aside");
    const item = aside?.querySelector("[aria-current=page]");
    const style = item === null || item === undefined ? null : getComputedStyle(item);
    return {
      aside: aside?.getBoundingClientRect().width ?? 0,
      item: item?.getBoundingClientRect().width ?? 0,
      radius: style?.borderRadius ?? "",
    };
  });
  expect(railBox.aside).toBeGreaterThan(240);

  // 中间帧：点一下收起，在过渡跑到第二帧时把 CSS transition 暂停并拖到 12% 位置，
  // 截图就是真实的中间状态（宽度 / 透明度 / 位移都停在半路），不是补间出来的假图。
  const pausedProperties = await page.evaluate(() => new Promise(resolve => {
    const button = [...document.querySelectorAll("button")].find(node => node.getAttribute("aria-label") === "收起侧边栏");
    button?.click();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const animations = document.getAnimations().filter(animation => animation instanceof CSSTransition);
      animations.forEach(animation => {
        animation.pause();
        animation.currentTime = Math.round(Number(animation.effect?.getComputedTiming().duration ?? 0) * 0.12);
      });
      resolve(animations.map(animation => `${animation.transitionProperty}@${Math.round(animation.currentTime ?? 0)}ms`));
    }));
  }));
  const midway = await page.evaluate(() => ({
    width: document.querySelector("aside")?.getBoundingClientRect().width ?? 0,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  await page.screenshot({ path: shot("r2-02-transition.png") });
  await page.evaluate(() => document.getAnimations().forEach(animation => animation.play()));
  expect(pausedProperties.some(property => property.startsWith("width@"))).toBe(true);
  expect(midway.width).toBeGreaterThan(120);
  expect(midway.width).toBeLessThan(railBox.aside);
  expect(midway.horizontalOverflow).toBe(false);

  await page.waitForTimeout(500);
  const collapsed = await page.evaluate(() => ({
    aside: document.querySelector("aside")?.getBoundingClientRect().width ?? 0,
    panel: document.querySelector("aside > div:last-child")?.getBoundingClientRect().width ?? 0,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  expect(collapsed.aside).toBeGreaterThanOrEqual(56);
  expect(collapsed.aside).toBeLessThanOrEqual(72);
  expect(collapsed.panel).toBe(0);
  expect(collapsed.horizontalOverflow).toBe(false);
  expect(railBox.item).toBe(36);
  expect(railBox.radius).toBe("12px");
  await page.screenshot({ path: shot("r2-03-collapsed.png") });

  // 收起态里，面板整体 inert：键盘与指针都进不去，只剩轨道图标
  const panelInert = await page.evaluate(() => document.querySelector("aside > div:last-child")?.hasAttribute("inert") ?? false);
  expect(panelInert).toBe(true);
  await page.getByRole("button", { name: "小红书（示例数据）" }).focus();
  await page.keyboard.press("Tab");
  const focusedInsidePanel = await page.evaluate(() => document.querySelector("aside > div:last-child")?.contains(document.activeElement) ?? false);
  expect(focusedInsidePanel).toBe(false);

  await rail.getByRole("button", { name: "展开侧边栏" }).click();
  await expect(page.getByRole("button", { name: "小红书", exact: true })).toBeVisible();
  await expect.poll(async () => page.evaluate(() => document.querySelector("aside")?.getBoundingClientRect().width ?? 0))
    .toBeGreaterThan(240);

  // 搜索 → 单条结果 → 预览弹层 → Esc 关闭并还原焦点
  await search.fill("口播");
  await search.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("r2-04-search.png") });
  const result = page.getByRole("button", { name: /口播写不顺/u });
  await result.click();
  await expect(page.getByRole("dialog", { name: /口播写不顺/u })).toBeVisible();
  await expect(page.getByRole("dialog").getByText("小红书 · 示例笔记")).toBeVisible();
  await page.screenshot({ path: shot("r2-05-dialog.png") });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(result).toBeFocused();

  // 有原文链接的条目：预览里可以复制链接并弹出轻提示
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
  await page.getByRole("button", { name: /用三个文件夹搭起/u }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "复制链接" }).click();
  await expect(page.getByRole("status")).toContainText(/已复制|复制失败/u);
  await page.screenshot({ path: shot("r2-06-toast.png") });
  await page.keyboard.press("Escape");
  // 弹层有退出动效，关完再去操作后面的控件（modal 期间页面是 inert 的）
  await expect(page.getByRole("dialog")).toBeHidden();
  // 等轻提示自己退场，后面的截图里不再挂着上一步的提示
  await expect(page.getByRole("status")).toHaveCount(0);

  // 空结果 → 缓存视图 → 返回搜索结果
  await search.fill("这条内容不存在");
  await search.press("Enter");
  await expect(page.getByText("没有找到匹配的笔记")).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: shot("r2-07-empty.png") });
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "本地缓存", exact: true })).toHaveAttribute("aria-pressed", "true");
  // 等卡片错峰入场播完再截图
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot("r2-08-cache.png") });
  await page.getByRole("button", { name: "本地缓存", exact: true }).click();
  await expect(page.getByRole("button", { name: "本地缓存", exact: true })).toHaveAttribute("aria-pressed", "false");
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
  await page.getByRole("button", { name: "本地缓存", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(result).toBeVisible();

  // 清空搜索后回到完整列表，排序入口（标题行右侧）键盘可用
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("article")).toHaveCount(12);
  const sort = page.getByRole("combobox", { name: "排序笔记" });
  await expect(sort).toBeVisible();
  await sort.focus();
  await sort.selectOption("oldest");
  await expect(page.getByRole("article")).toHaveCount(12);
  await expect(page.getByRole("article").first()).toContainText("把旧笔记重新读一遍");
  await sort.selectOption("newest");
  await expect(page.getByRole("article").first()).toContainText("用三个文件夹搭起");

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

  // 响应式：1024 收起态 + 手机抽屉（截图用）
  if (await page.getByRole("button", { name: "展开侧边栏" }).isVisible()) {
    await page.getByRole("button", { name: "展开侧边栏" }).click();
    await expect.poll(async () => page.evaluate(() => document.querySelector("aside")?.getBoundingClientRect().width ?? 0))
      .toBeGreaterThan(240);
  }
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: shot("r2-09-1024.png") });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  if (await page.getByRole("button", { name: "收起内容源" }).isVisible()) {
    await page.getByRole("button", { name: "收起内容源" }).click();
    await page.waitForTimeout(350);
  }
  await page.screenshot({ path: shot("r2-10-mobile.png") });
  await page.getByRole("button", { name: "打开内容源" }).click();
  await expect(page.getByRole("navigation", { name: "内容源列表" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: shot("r2-11-mobile-drawer.png") });

  expect(feedRequests).toContain("POST /api/v1/feed/search");
  expect(feedRequests.filter(request => request === "GET /api/v1/feed/cache")).toHaveLength(2);
  expect(oldRequests).toEqual([]);
  expect(errors).toEqual([]);
}
