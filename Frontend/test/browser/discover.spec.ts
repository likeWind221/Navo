import { expect as expectPage } from "@playwright/test";
import { expect } from "vitest";
import { artifactPath, test } from "./fixture.js";

test("Discover 提示气泡在激活按钮时收起，重新悬停或聚焦后恢复", async ({ web: { page, url } }) => {
  await page.goto(url);
  const sidebarToggle = page.getByRole("banner").getByRole("button", { name: /侧边栏/u });
  const collapseBubble = page.getByText("收起侧边栏", { exact: true });
  const expandBubble = page.getByText("展开侧边栏", { exact: true });

  await sidebarToggle.hover();
  await expectPage(collapseBubble).toHaveCSS("opacity", "1");
  await sidebarToggle.click();
  await expectPage(sidebarToggle).toHaveAttribute("aria-expanded", "false");
  await expectPage(expandBubble).toBeHidden();
  await page.mouse.move(300, 100);
  await sidebarToggle.hover();
  await expectPage(expandBubble).toHaveCSS("opacity", "1");
  await sidebarToggle.click();
  await expectPage(collapseBubble).toBeHidden();

  const sidebar = page.getByRole("complementary", { name: "侧边栏" });
  const sourceIcon = sidebar.getByRole("button", { name: "内容源", exact: true });
  const sourceBubble = sidebar.locator('[data-side="right"]').getByText("内容源", { exact: true });
  await page.mouse.move(300, 100);
  await page.keyboard.press("Tab");
  await expectPage(sidebar.getByRole("button", { name: "Chat" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expectPage(sourceIcon).toBeFocused();
  await expectPage(sourceBubble).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  await expectPage(sourceBubble).toBeHidden();
  await expectPage(sourceIcon).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expectPage(sidebarToggle).toBeFocused();
  await expectPage(collapseBubble).toHaveCSS("opacity", "1");
});

test("Discover supports search, preview, cache, retry and mobile navigation", async ({ web: { page, url } }) => {
  const oldRequests: string[] = [];
  const errors: string[] = [];
  const missing: string[] = [];
  const feedRequests: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/v1\/(projects|agent|sessions)(\/|$)/u.test(path)) {
      oldRequests.push(request.url());
    }
    if (path.startsWith("/api/v1/feed/")) feedRequests.push(`${request.method()} ${path}`);
  });
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text());
  });
  page.on("response", response => {
    if (response.status() === 404) missing.push(response.url());
  });
  await page.goto(url, { waitUntil: "networkidle" });

  const rail = page.getByRole("complementary", { name: "侧边栏" });
  const topbar = page.getByRole("banner");
  const sidebarToggle = topbar.getByRole("button", { name: /侧边栏/u });
  const sourceIcon = rail.getByRole("button", { name: "内容源" });
  const search = page.getByRole("searchbox", { name: "搜索小红书笔记" });
  await sourceIcon.click();
  await page.mouse.move(300, 100);
  await page.waitForTimeout(200);

  await expectPage(sidebarToggle).toHaveAttribute("aria-expanded", "true");
  const sidebarId = await rail.getAttribute("id");
  expect(sidebarId).toBeTruthy();
  await expectPage(sidebarToggle).toHaveAttribute("aria-controls", sidebarId ?? "");
  await expectPage(rail.getByRole("button", { name: /侧边栏/u })).toHaveCount(0);
  const desktopToggle = await sidebarToggle.boundingBox();
  const desktopSource = await sourceIcon.boundingBox();
  expect(desktopToggle?.x).toBe(desktopSource?.x);
  expect(desktopToggle?.width).toBe(desktopSource?.width);

  await expectPage(page.getByRole("heading", { name: "小红书", level: 1 })).toBeVisible();
  await expectPage(page.getByRole("article")).toHaveCount(12);
  await expectPage(page.getByText("示例模式", { exact: true })).toHaveCount(0);
  await expectPage(page.getByText("从一个关键词开始，把值得回看的笔记留在本地。")).toHaveCount(0);
  const srCount = await page.getByText(/条示例笔记/u).evaluate(node => {
    const box = node.getBoundingClientRect();
    return { width: box.width, height: box.height, clip: getComputedStyle(node).clipPath };
  });
  expect(srCount.width).toBeLessThan(2);
  expect(srCount.height).toBeLessThan(2);
  expect(srCount.clip).toContain("inset(50%)");
  await expectPage(page.getByRole("tab")).toHaveCount(0);
  await expectPage(page.getByRole("button", { name: "工作流", exact: true })).toHaveCount(0);
  await expectPage(page.getByRole("button", { name: "本地缓存", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: artifactPath("r2-01-open.png") });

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
  const centering = await page.locator("form[role=search]").evaluate(form => {
    const main = form.closest("main");
    if (!main) throw new Error("Discover search form is outside the main region");
    const card = main.getBoundingClientRect();
    const box = form.getBoundingClientRect();
    return Math.abs((box.left - card.left) - (card.right - box.right));
  });
  expect(centering).toBeLessThan(2);

  const railBox = await page.evaluate(() => {
    const aside = document.querySelector("aside");
    const item = aside?.querySelector("button[aria-controls]");
    const style = item === null || item === undefined ? null : getComputedStyle(item);
    return {
      aside: aside?.getBoundingClientRect().width ?? 0,
      item: item?.getBoundingClientRect().width ?? 0,
      radius: style?.borderRadius ?? "",
    };
  });
  expect(railBox.aside).toBeGreaterThan(240);

  const pausedProperties = await page.evaluate(() => new Promise<string[]>(resolve => {
    const button = [...document.querySelectorAll("button")].find(node => node.getAttribute("aria-label") === "收起侧边栏");
    button?.click();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const animations = document.getAnimations().filter(animation => animation instanceof CSSTransition);
      animations.forEach(animation => {
        animation.pause();
        animation.currentTime = Math.round(Number(animation.effect?.getComputedTiming().duration ?? 0) * 0.12);
      });
      resolve(animations.map(animation => `${animation.transitionProperty}@${Math.round(Number(animation.currentTime ?? 0))}ms`));
    }));
  }));
  const midway = await page.evaluate(() => ({
    width: document.querySelector("aside")?.getBoundingClientRect().width ?? 0,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
  await page.screenshot({ path: artifactPath("r2-02-transition.png") });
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
  expect(railBox.radius).toBe("8px");
  await page.screenshot({ path: artifactPath("r2-03-collapsed.png") });

  const panelInert = await page.evaluate(() => document.querySelector("aside > div:last-child")?.hasAttribute("inert") ?? false);
  expect(panelInert).toBe(true);
  await page.getByRole("button", { name: "内容源" }).focus();
  await page.keyboard.press("Tab");
  const focusedInsidePanel = await page.evaluate(() => document.querySelector("aside > div:last-child")?.contains(document.activeElement) ?? false);
  expect(focusedInsidePanel).toBe(false);

  await expectPage(sidebarToggle).toHaveAttribute("aria-expanded", "false");
  await sidebarToggle.click();
  await expectPage(page.getByRole("button", { name: "小红书", exact: true })).toBeVisible();
  await expectPage.poll(async () => page.evaluate(() => document.querySelector("aside")?.getBoundingClientRect().width ?? 0))
    .toBeGreaterThan(240);

  await search.fill("口播");
  await search.press("Enter");
  await expectPage(page.getByRole("article")).toHaveCount(1);
  await page.waitForTimeout(600);
  await page.screenshot({ path: artifactPath("r2-04-search.png") });
  const result = page.getByRole("button", { name: /口播写不顺/u });
  await result.click();
  await expectPage(page.getByRole("dialog", { name: /口播写不顺/u })).toBeVisible();
  await expectPage(page.getByRole("dialog").getByText("小红书 · 示例笔记")).toBeVisible();
  await page.screenshot({ path: artifactPath("r2-05-dialog.png") });
  await page.keyboard.press("Escape");
  await expectPage(page.getByRole("dialog")).toBeHidden();
  await expectPage(result).toBeFocused();

  await page.getByRole("button", { name: "清空搜索" }).click();
  await expectPage(page.getByRole("article")).toHaveCount(12);
  await page.getByRole("button", { name: /用三个文件夹搭起/u }).click();
  await expectPage(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "复制链接" }).click();
  await expectPage(page.getByRole("status")).toContainText(/已复制|复制失败/u);
  await page.screenshot({ path: artifactPath("r2-06-toast.png") });
  await page.keyboard.press("Escape");
  await expectPage(page.getByRole("dialog")).toBeHidden();
  await expectPage(page.getByRole("status")).toHaveCount(0);

  await search.fill("这条内容不存在");
  await search.press("Enter");
  await expectPage(page.getByText("没有找到匹配的笔记")).toBeVisible();
  await page.waitForTimeout(600);
  await page.screenshot({ path: artifactPath("r2-07-empty.png") });
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expectPage(page.getByRole("article")).toHaveCount(4);
  await expectPage(page.getByRole("button", { name: "本地缓存", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(800);
  await page.screenshot({ path: artifactPath("r2-08-cache.png") });
  await page.getByRole("button", { name: "本地缓存", exact: true }).click();
  await expectPage(page.getByRole("button", { name: "本地缓存", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expectPage(page.getByText("没有找到匹配的笔记")).toBeVisible();

  await page.route("**/api/v1/feed/search", route => route.fulfill({ status: 503, json: {
    code: "source-unavailable", message: "内容源查询失败。可以重试或查看本地缓存。", details: { retryable: true },
  } }), { times: 1 });
  await search.fill("口播");
  await search.press("Enter");
  await expectPage(page.getByRole("alert")).toContainText("内容源查询失败");
  await page.getByRole("button", { name: "查看本地缓存" }).click();
  await expectPage(page.getByRole("article")).toHaveCount(4);
  await page.getByRole("button", { name: "本地缓存", exact: true }).click();
  await expectPage(page.getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "重试", exact: true }).click();
  await expectPage(page.getByRole("article")).toHaveCount(1);
  await expectPage(result).toBeVisible();

  await page.getByRole("button", { name: "清空搜索" }).click();
  await expectPage(page.getByRole("article")).toHaveCount(12);
  const sort = page.getByRole("combobox", { name: "排序笔记" });
  await expectPage(sort).toBeVisible();
  await sort.focus();
  await sort.selectOption("oldest");
  await expectPage(page.getByRole("article")).toHaveCount(12);
  await expectPage(page.getByRole("article").first()).toContainText("把旧笔记重新读一遍");
  await sort.selectOption("newest");
  await expectPage(page.getByRole("article").first()).toContainText("用三个文件夹搭起");

  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      loaded: document.fonts.check('14px "OPPO Sans"'),
      weights: [...document.fonts].filter(face => !face.family.startsWith("KaTeX_")).map(face => `${face.weight}:${face.status}`).sort(),
      family: getComputedStyle(document.body).fontFamily,
    };
  });
  expect(fonts.loaded).toBe(true);
  expect(fonts.weights).toEqual(["400:loaded", "500:loaded", "700:loaded"]);
  expect(fonts.family).toContain("OPPO Sans");
  expect(fonts.family).toContain("Microsoft YaHei");
  expect(missing).toEqual([]);

  if (await page.getByRole("button", { name: "展开侧边栏" }).isVisible()) {
    await page.getByRole("button", { name: "展开侧边栏" }).click();
    await expectPage.poll(async () => page.evaluate(() => document.querySelector("aside")?.getBoundingClientRect().width ?? 0))
      .toBeGreaterThan(240);
  }
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: artifactPath("r2-09-1024.png") });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(350);
  if (await sidebarToggle.getAttribute("aria-expanded") === "true") {
    await sidebarToggle.click();
    await page.waitForTimeout(350);
  }
  await page.screenshot({ path: artifactPath("r2-10-mobile.png") });
  await sidebarToggle.click();
  await expectPage(page.getByRole("navigation", { name: "内容源列表" })).toBeVisible();
  await page.waitForTimeout(400);
  const mobileToggle = await sidebarToggle.boundingBox();
  const mobileSource = await sourceIcon.boundingBox();
  expect(mobileToggle?.x).toBe(mobileSource?.x);
  expect(mobileToggle?.width).toBe(mobileSource?.width);
  await page.screenshot({ path: artifactPath("r2-11-mobile-drawer.png") });

  expect(feedRequests).toContain("POST /api/v1/feed/search");
  expect(feedRequests.filter(request => request === "GET /api/v1/feed/cache")).toHaveLength(2);
  expect(oldRequests).toEqual([]);
  expect(errors).toEqual([]);
});
