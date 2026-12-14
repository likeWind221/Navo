import { expect as expectPage, type Page } from "@playwright/test";
import { expect } from "vitest";
import { artifactPath, browserTest } from "./fixture.js";

const test = browserTest("integration");

async function openSources(page: Page): Promise<void> {
  const sidebar = page.getByRole("complementary", { name: "侧边栏" });
  const toggle = page.getByRole("banner").getByRole("button", { name: /侧边栏/u });
  const collapsed = await toggle.getAttribute("aria-expanded") === "false";
  if (collapsed) await toggle.click();
  await sidebar.getByRole("button", { name: "内容源", exact: true }).click();
  if (collapsed) await toggle.click();
}

test("卡片对齐作者头像和点赞数，收藏不打开详情，单击封面进入笔记并可返回", async ({ web: { page, url } }) => {
  const avatar = new URL("test-avatar.svg", url).href;
  const cover = new URL("test-cover.svg", url).href;
  const image = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><rect width="30" height="30" fill="purple"/></svg>';
  await page.route("**/test-*.svg", route => route.fulfill({ body: image, contentType: "image/svg+xml" }));
  await page.route("**/missing-avatar.svg", route => route.fulfill({ status: 404 }));
  await page.route("**/navo/v1/feed?*", route => route.fulfill({ json: {
    sourceId: "xiaohongshu",
    entries: [{
      id: "1", title: "笔记标题", cover, url: "https://www.xiaohongshu.com/explore/1",
      author: { name: "作者名很长用于验证窄屏空间不足时的处理", avatarUrl: avatar },
      publishedAt: "2026-11-28", stats: { likes: 12_300 },
    }, {
      id: "2", title: "没有封面的笔记", url: "https://www.xiaohongshu.com/explore/2",
      author: { name: "备用作者", avatarUrl: new URL("missing-avatar.svg", url).href },
      stats: { likes: 0 },
    }],
  } }));

  await page.goto(url);
  await openSources(page);
  await expectPage(page.getByRole("img", { name: "视频", exact: true })).toHaveCount(0);
  const first = page.getByRole("article").first();
  const second = page.getByRole("article").nth(1);
  const avatarImage = first.locator('img[src$="test-avatar.svg"]');
  const likes = first.getByText("1.2万", { exact: true });
  const bookmark = first.getByRole("button", { name: "收藏动效预览" });
  await expectPage(avatarImage).toBeVisible();
  await expect.poll(() => avatarImage.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  await expectPage(second.locator('img[src$="missing-avatar.svg"]')).toBeHidden();
  await expectPage(second.getByText("备", { exact: true })).toBeVisible();
  await expectPage(second.getByText("0", { exact: true })).toBeVisible();

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 740 });
    const cardBox = (await first.boundingBox())!;
    const buttonBox = (await bookmark.boundingBox())!;
    const avatarBox = (await avatarImage.boundingBox())!;
    const likesBox = (await likes.boundingBox())!;
    const dateBox = (await first.locator("time").boundingBox())!;
    expect(buttonBox.x).toBeGreaterThan(cardBox.x + cardBox.width / 2);
    expect(buttonBox.y - cardBox.y).toBeLessThan(20);
    expect(dateBox.x + dateBox.width).toBeLessThan(likesBox.x);
    expect(Math.abs(avatarBox.y + avatarBox.height / 2 - likesBox.y - likesBox.height / 2)).toBeLessThan(2);
  }

  await page.setViewportSize({ width: 1440, height: 740 });
  expect(await bookmark.evaluate((element: HTMLButtonElement) => {
    element.click();
    return element.querySelector("svg")?.getAnimations().length ?? 0;
  })).toBeGreaterThan(0);
  const preview = page.getByRole("article", { name: "笔记详情" });
  let requests = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/navo/v1/detail", async route => {
    requests++;
    expect(route.request().postDataJSON()).toEqual({ id: "1", sourceId: "xiaohongshu" });
    await pending;
    await route.fulfill({ json: { sourceId: "xiaohongshu", entry: {
      id: "1", title: "笔记标题", description: "笔记正文", images: [cover, avatar],
      stats: { comments: 35, likes: 42, collections: 7, shares: 1 }, commentStatus: "partial",
      comments: Array.from({ length: 20 }, (_, i) => ({
        isAuthor: i === 19, avatarUrl: avatar, ipLocation: "浙江",
        content: "评论内容 " + i, author: "读者 " + i, likes: i, publishedAt: new Date(2026, 0, 21 - i).toISOString(),
      })),
    } } });
  });
  await expectPage(preview).toBeHidden();
  const coverBox = (await first.locator('img[src$="test-cover.svg"]').boundingBox())!;
  await page.mouse.click(coverBox.x + coverBox.width / 2, coverBox.y + coverBox.height / 2);
  await expectPage(page.getByText("正在加载笔记和评论…")).toBeVisible();
  await expectPage(preview.getByRole("img", { name: "笔记图片 1" })).toHaveAttribute("src", cover);
  release();
  await expectPage(preview.getByText("笔记正文")).toBeVisible();
  const comments = page.getByRole("region", { name: "评论" });
  await expectPage(comments.getByText(/^评论内容/).first()).toHaveText("评论内容 19");
  await expectPage(comments.getByText("作者", { exact: true })).toBeVisible();
  await expectPage(comments.getByText("仅展示首屏 20 条评论")).toBeAttached();
  await expectPage(preview.getByTitle("收藏")).toHaveText("7");
  const footer = page.locator('footer[aria-label="笔记互动数据"]');
  const media = page.getByRole("region", { name: "笔记图片" });
  const body = page.getByText("笔记正文");
  async function checkAlignment() {
    const bounds = (await media.boundingBox())!;
    const author = footer.getByText("作者名很长用于验证窄屏空间不足时的处理");
    await expectPage(author).toBeVisible();
    if (page.viewportSize()!.width > 720) {
      expect((await author.boundingBox())!.x).toBeGreaterThan(bounds.x + bounds.width / 2);
    }
    for (const item of [body, footer]) {
      const box = (await item.boundingBox())!;
      expect(Math.abs(box.x - bounds.x)).toBeLessThan(1);
      expect(Math.abs(box.width - bounds.width)).toBeLessThan(1);
    }
    const bar = (await footer.boundingBox())!;
    expect(Math.abs(bar.y + bar.height - page.viewportSize()!.height)).toBeLessThan(2);
  }
  const topBar = (await page.getByRole("button", { name: "刷新详情" }).locator("..").boundingBox())!;
  expect((await media.boundingBox())!.y - topBar.y - topBar.height).toBeGreaterThanOrEqual(15);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => Math.round((await footer.boundingBox())!.y + (await footer.boundingBox())!.height)).toBe(1080);
  await checkAlignment();
  await page.setViewportSize({ width: 1440, height: 740 });
  await checkAlignment();
  await preview.evaluate(node => { node.scrollTop = node.scrollHeight; });
  expect(await preview.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await checkAlignment();
  const textBox = (await body.boundingBox())!;
  expect(textBox.y + textBox.height).toBeLessThanOrEqual((await footer.boundingBox())!.y);
  await preview.evaluate(node => { node.scrollTop = 0; });
  await preview.getByRole("button", { name: "查看大图 1" }).click();
  const viewer = page.getByRole("dialog", { name: "查看大图" });
  await viewer.getByRole("button", { name: "放大" }).click();
  await expectPage(viewer.getByRole("button", { name: "缩小" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expectPage(viewer.getByText("2 / 2")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Escape");
  await expectPage(viewer).toBeHidden();
  await expectPage(preview).toBeVisible();
  await page.screenshot({ path: artifactPath("post-desktop.png"), animations: "disabled" });
  await comments.getByRole("button", { name: "推荐" }).click();
  await expectPage(comments.getByText(/^评论内容/).first()).toHaveText("评论内容 0");
  await comments.getByRole("button", { name: "最新" }).click();
  await expectPage(comments.getByText(/^评论内容/).first()).toHaveText("评论内容 0");
  await page.getByRole("button", { name: "下一张" }).click();
  await expectPage(preview.getByText("2 / 2")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("banner").getByRole("button", { name: /侧边栏/u }).click();
  await checkAlignment();
  await footer.evaluate(node => { node.parentElement!.parentElement!.scrollTop = 450; });
  await checkAlignment();
  await footer.evaluate(node => { node.parentElement!.parentElement!.scrollTop = 0; });
  await page.screenshot({ path: artifactPath("post-mobile.png"), animations: "disabled" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "返回", exact: true }).click();
  await expectPage(first).toBeVisible();
  expect(requests).toBe(1);
});

test("确认退出后清除登录状态和旧结果，重新扫码连接后才读取首页", async ({ web: { page, url } }) => {
  let connected = true;
  let logoutCalls = 0;
  let loginCalls = 0;
  let feedCalls = 0;
  const source = () => ({
    id: "xiaohongshu",
    name: "小红书",
    capabilities: ["feed", "search", "detail", "login"],
    status: connected ? "authorized" : "not-connected",
    ...(connected && { accountName: loginCalls ? "新账号" : "旧账号" }),
  });
  const entry = (title: string) => ({ id: "1", title, url: "https://www.xiaohongshu.com/explore/1" });

  await page.route("**/navo/v1/sources", route => route.fulfill({ json: { sources: [source()] } }));
  await page.route("**/navo/v1/feed?*", route => route.fulfill({ json: {
    sourceId: "xiaohongshu",
    entries: [entry(`首页 ${++feedCalls}`)],
  } }));
  await page.route("**/navo/v1/search", route => route.fulfill({ json: {
    sourceId: "xiaohongshu",
    keyword: "Alpha",
    entries: [entry("搜索结果 Alpha")],
  } }));
  await page.route("**/navo/v1/logout", async route => {
    expect(route.request().postDataJSON()).toEqual({ sourceId: "xiaohongshu" });
    if (++logoutCalls === 1) {
      await route.fulfill({ status: 502, json: { error: "source_unavailable" } });
      return;
    }
    connected = false;
    await route.fulfill({ json: { sourceId: "xiaohongshu" } });
  });
  await page.route("**/navo/v1/login", async route => {
    expect(route.request().postDataJSON()).toEqual({ sourceId: "xiaohongshu" });
    loginCalls += 1;
    connected = true;
    await route.fulfill({ json: source() });
  });

  await page.goto(url);
  await openSources(page);
  const titles = page.getByRole("tabpanel").locator("article h3");
  await expectPage(titles).toHaveText(["首页 1"]);
  const search = page.getByRole("searchbox");
  await search.fill("Alpha");
  await search.press("Enter");
  await expectPage(titles).toHaveText(["搜索结果 Alpha"]);

  const logout = page.getByRole("button", { name: "退出", exact: true });
  const dialog = page.getByRole("dialog", { name: "退出小红书？" });
  await logout.click();
  await dialog.getByRole("button", { name: "取消" }).click();
  await expectPage(dialog).toBeHidden();
  expect(logoutCalls).toBe(0);
  await expectPage(titles).toHaveText(["搜索结果 Alpha"]);

  await logout.click();
  await dialog.getByRole("button", { name: "确认退出" }).click();
  await expectPage(dialog.getByRole("alert")).toHaveText("退出失败，请重试。");
  await dialog.getByRole("button", { name: "确认退出" }).click();
  await expectPage(dialog).toBeHidden();
  await expectPage(logout).toHaveCount(0);
  await expectPage(page.getByText("旧账号")).toHaveCount(0);
  await expectPage(titles).toHaveCount(0);
  await expectPage(page.getByRole("tab", { name: "Alpha" })).toHaveCount(0);
  await expectPage(search).toBeDisabled();
  expect(await page.evaluate(() => sessionStorage.getItem("navo:xhs:home-v1"))).toBeNull();

  await page.reload();
  await openSources(page);
  const login = page.getByRole("button", { name: "扫码登录" });
  await expectPage(login).toBeVisible();
  expect(feedCalls).toBe(1);
  await login.click();
  await expectPage(page.getByText("新账号")).toBeVisible();
  await expectPage(titles).toHaveText(["首页 2"]);
  expect([logoutCalls, loginCalls, feedCalls]).toEqual([2, 1, 2]);
});

test("小红书标签页保留每批结果，刷新只请求当前标签", async ({ web: { page, url } }) => {
  const requests: string[] = [];
  let homeReads = 0;
  let alphaReads = 0;
  await page.route(/\/navo\/v1\/(?:feed|search)(?:\?|$)/u, async route => {
    const request = route.request();
    const location = new URL(request.url());
    const isHome = location.pathname.endsWith("/feed");
    const input = isHome ? null : request.postDataJSON() as { keyword: string; sourceId: string };
    expect(input?.sourceId ?? location.searchParams.get("sourceId")).toBe("xiaohongshu");
    const keyword = input?.keyword;
    requests.push(keyword ?? "首页");
    if (keyword === "Alpha" && ++alphaReads === 2) {
      await route.fulfill({ status: 503, json: { error: "source_verification_required" } });
      return;
    }
    const title = isHome ? `首页 ${++homeReads}` : keyword === "Alpha" ? `Alpha ${alphaReads}` : "Beta 1";
    await route.fulfill({ json: {
      sourceId: "xiaohongshu",
      ...(keyword === undefined ? {} : { keyword }),
      entries: [
        { id: "1", title, url: "https://www.xiaohongshu.com/explore/1", publishedAt: "2026-12-01" },
        { id: "2", title: "第二条", url: "https://www.xiaohongshu.com/explore/2", publishedAt: "2026-12-02" },
      ],
    } });
  });

  await page.goto(url);
  await openSources(page);
  const tabs = page.getByRole("main").getByRole("tablist", { name: "小红书内容" });
  const titles = page.getByRole("tabpanel").locator("article h3");
  const search = page.getByRole("searchbox", { name: "搜索小红书笔记" });
  const home = tabs.getByRole("tab", { name: "首页" });
  await expectPage(home).toHaveAttribute("aria-selected", "true");
  await expectPage(home.locator("svg")).toBeVisible();
  await expectPage(titles).toHaveText(["首页 1", "第二条"]);
  await expectPage(page.getByRole("search").locator('img[src*="xiaohongshu"]')).toBeVisible();
  const logos = await page.locator("header, aside").locator('img[src*="xiaohongshu"]').count();
  expect(logos).toBe(2);
  const sourceList = page.getByRole("navigation", { name: "内容源列表" });
  await expectPage(sourceList.getByText("抖音")).toBeVisible();
  await expectPage(sourceList.getByText("YouTube")).toBeVisible();
  await expectPage(sourceList.getByText("Google 学术")).toBeVisible();

  await search.fill("  Alpha  ");
  await search.press("Enter");
  const alpha = tabs.getByRole("tab", { name: "Alpha" });
  await expectPage(alpha).toHaveAttribute("aria-selected", "true");
  await expectPage(titles).toHaveText(["Alpha 1", "第二条"]);
  await expectPage(tabs).toHaveAttribute("aria-orientation", "vertical");
  const homeBox = await home.boundingBox();
  const alphaBox = await alpha.boundingBox();
  expect(alphaBox?.x).toBe(homeBox?.x);
  expect(alphaBox?.y).toBeGreaterThan(homeBox?.y ?? Infinity);
  const homeButton = await home.locator("..").boundingBox();
  const alphaButton = await alpha.locator("..").boundingBox();
  expect(alphaButton?.width).toBeGreaterThan(homeButton?.width ?? Infinity);

  await search.fill("Beta");
  await search.press("Enter");
  await expectPage(titles).toHaveText(["Beta 1", "第二条"]);
  await expectPage(tabs.getByRole("tab")).toHaveCount(3);

  await home.click();
  await expectPage(titles).toHaveText(["首页 1", "第二条"]);
  await home.press("ArrowDown");
  await expectPage(alpha).toHaveAttribute("aria-selected", "true");
  await expectPage(titles).toHaveText(["Alpha 1", "第二条"]);
  expect(requests).toEqual(["首页", "Alpha", "Beta"]);

  const refreshSearch = page.getByRole("button", { name: "刷新搜索结果" });
  await refreshSearch.click();
  await expectPage(page.getByRole("alert")).toHaveText("小红书要求安全验证，请处理后重试。");
  await expectPage(titles).toHaveText(["Alpha 1", "第二条"]);
  await refreshSearch.click();
  await expectPage(titles).toHaveText(["Alpha 3", "第二条"]);

  await home.click();
  await expectPage(titles).toHaveText(["首页 1", "第二条"]);
  await page.getByRole("button", { name: "刷新首页" }).click();
  await expectPage(titles).toHaveText(["首页 2", "第二条"]);

  await search.fill("Alpha");
  await search.press("Enter");
  await expectPage(tabs.getByRole("tab")).toHaveCount(3);
  await expectPage(titles).toHaveText(["Alpha 3", "第二条"]);
  expect(requests).toEqual(["首页", "Alpha", "Beta", "Alpha", "Alpha", "首页"]);

  await tabs.getByRole("button", { name: "关闭「Beta」标签页" }).click();
  await expectPage(tabs.getByRole("tab", { name: "Beta" })).toHaveCount(0);
  await expectPage(alpha).toBeFocused();
  await expectPage(titles).toHaveText(["Alpha 3", "第二条"]);

  await alpha.press("Delete");
  await expectPage(tabs.getByRole("tab")).toHaveCount(1);
  await expectPage(home).toBeFocused();
  await expectPage(search).toHaveValue("");
  await expectPage(titles).toHaveText(["首页 2", "第二条"]);
  await home.press("Delete");
  await expectPage(home).toHaveAttribute("aria-selected", "true");
  expect(requests).toEqual(["首页", "Alpha", "Beta", "Alpha", "Alpha", "首页"]);

  await search.fill("Alpha");
  await search.press("Enter");
  await expectPage(titles).toHaveText(["Alpha 4", "第二条"]);
  expect(requests.at(-1)).toBe("Alpha");
});

for (const width of [1440, 390]) {
  test(`搜索和标签栏滚动时固定在顶部（${width}px）`, async ({ web: { page, url } }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.route("**/navo/v1/feed?*", route => route.fulfill({ json: {
      sourceId: "xiaohongshu",
      entries: Array.from({ length: 30 }, (_, index) => ({
        id: String(index),
        title: `笔记 ${index + 1}`,
        url: `https://www.xiaohongshu.com/explore/${index}`,
      })),
    } }));

    await page.goto(url);
    await openSources(page);
    const main = page.getByRole("main");
    await expectPage(main.locator("article")).toHaveCount(30);
    await page.evaluate(() => window.scrollTo(0, 1000));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const banner = page.getByRole("banner");
    await expectPage(banner.getByText("觅知", { exact: true })).toBeVisible();
    await expectPage(page).toHaveTitle("觅知");
    const brandIcon = banner.locator('img[alt=""]');
    await expectPage(brandIcon).toHaveCount(1);
    expect(await brandIcon.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

    const topbar = await banner.boundingBox();
    const header = main.locator("header");
    const sticky = await header.boundingBox();
    expect(sticky?.y).toBeCloseTo((topbar?.y ?? 0) + (topbar?.height ?? 0));
    expect(sticky?.width).toBeCloseTo(await main.evaluate(element => element.clientWidth));
    await expectPage(header).toHaveCSS("border-bottom-width", "0px");
    expect(await header.evaluate(element => getComputedStyle(element).backgroundImage)).toContain("linear-gradient");

    const form = main.getByRole("search");
    const search = await form.boundingBox();
    const input = await form.getByRole("searchbox").boundingBox();
    const logo = await form.locator("img").boundingBox();
    const refresh = await header.getByRole("button", { name: "刷新首页" }).boundingBox();
    expect((refresh?.x ?? Infinity) + (refresh?.width ?? 0)).toBeLessThan(search?.x ?? 0);
    expect(logo?.x).toBeGreaterThan(search?.x ?? Infinity);
    expect((logo?.x ?? Infinity) + (logo?.width ?? 0)).toBeLessThan(input?.x ?? 0);
    await expectPage(form.getByRole("searchbox")).toBeInViewport();
    const tabs = main.getByRole("tablist");
    const rail = await tabs.boundingBox();
    const panel = await main.getByRole("tabpanel").boundingBox();
    expect((search?.x ?? 0) + (search?.width ?? 0) / 2).toBeCloseTo((panel?.x ?? 0) + (panel?.width ?? 0) / 2);
    expect((rail?.x ?? Infinity) + (rail?.width ?? 0)).toBeLessThan(panel?.x ?? 0);
    expect(rail?.y).toBeGreaterThan((sticky?.y ?? 0) + (sticky?.height ?? 0));
    const home = tabs.getByRole("tab", { name: "首页" });
    const homeBox = await home.boundingBox();
    expect((homeBox?.x ?? Infinity) - (sticky?.x ?? 0)).toBeLessThan(16);
    expect((homeBox?.y ?? 0) + (homeBox?.height ?? 0) / 2).toBeCloseTo((rail?.y ?? 0) + (rail?.height ?? 0) / 2);
    await expectPage(home).toBeInViewport();
    await expectPage(main.getByRole("button", { name: "刷新首页" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect((await home.boundingBox())?.y).toBeCloseTo(homeBox?.y ?? 0);

    await home.hover();
    await expect.poll(async () => (await home.boundingBox())?.width ?? 0).toBeGreaterThan(homeBox?.width ?? Infinity);
    await page.mouse.move(0, 0);

    if (width <= 760) {
      await banner.getByRole("button", { name: "展开侧边栏" }).click();
      const drawer = await page.getByRole("complementary", { name: "侧边栏" }).boundingBox();
      expect(drawer?.y).toBeCloseTo((topbar?.y ?? 0) + (topbar?.height ?? 0));
    }
  });
}

test("开发时重载不重新请求首页，手动刷新才重取", async ({ web: { page, url } }) => {
  let homeReads = 0;
  await page.route(/\/navo\/v1\/feed(?:\?|$)/u, async route => {
    homeReads += 1;
    await route.fulfill({ json: {
      sourceId: "xiaohongshu",
      entries: [{ id: "1", title: `首页 ${homeReads}`, url: "https://www.xiaohongshu.com/explore/1" }],
    } });
  });

  await page.goto(url);
  await openSources(page);
  const titles = page.getByRole("tabpanel").locator("article h3");
  await expectPage(titles).toHaveText(["首页 1"]);
  expect(homeReads).toBe(1);

  await page.reload();
  await openSources(page);
  await expectPage(titles).toHaveText(["首页 1"]);
  expect(homeReads).toBe(1);

  await page.getByRole("button", { name: "刷新首页" }).click();
  await expectPage(titles).toHaveText(["首页 2"]);
  expect(homeReads).toBe(2);
});

test("点击内容源按钮和条目不会重复请求首页", async ({ web: { page, url } }) => {
  let homeReads = 0;
  await page.route(/\/navo\/v1\/feed(?:\?|$)/u, async route => {
    homeReads += 1;
    await route.fulfill({ json: {
      sourceId: "xiaohongshu",
      entries: [{ id: "1", title: `首页 ${homeReads}`, url: "https://www.xiaohongshu.com/explore/1" }],
    } });
  });

  await page.goto(url);
  await openSources(page);
  const titles = page.getByRole("tabpanel").locator("article h3");
  await expectPage(titles).toHaveText(["首页 1"]);
  expect(homeReads).toBe(1);

  await page.getByRole("button", { name: "内容源" }).click();
  await page.getByRole("navigation", { name: "内容源列表" }).getByRole("button", { name: "小红书" }).click();
  await expectPage(titles).toHaveText(["首页 1"]);
  expect(homeReads).toBe(1);
});

test("视频播放失败时保留封面和原文入口，评论读取失败与零评论分开显示", async ({ web: { page, url } }) => {
  const entry = { id: "video", title: "视频笔记", type: "video", url: "https://www.xiaohongshu.com/explore/video",
    cover: new URL("cover.svg", url).href };
  await page.route("**/cover.svg", route => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>' }));
  await page.route("**/navo/v1/feed?*", route => route.fulfill({ json: { sourceId: "xiaohongshu", entries: [entry] } }));
  await page.route("**/missing.mp4", route => route.fulfill({ status: 404 }));
  let empty = false;
  await page.route("**/navo/v1/detail", route => route.fulfill({ json: { sourceId: "xiaohongshu", entry: {
    ...entry, videoUrl: empty ? undefined : new URL("missing.mp4", url).href, commentStatus: empty ? "empty" : "unavailable",
  } } }));
  await page.goto(url);
  await openSources(page);
  const card = page.getByRole("button", { name: "视频笔记" });
  const marker = page.getByRole("img", { name: "视频", exact: true });
  await expectPage(marker).toBeVisible();
  await expectPage(page.locator("video")).toHaveCount(0);
  const box = (await marker.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expectPage(page.getByText("视频加载失败，请打开原文播放视频")).toBeVisible();
  await expectPage(page.getByRole("link", { name: "打开原文" })).toHaveAttribute("href", entry.url);
  await expectPage(page.getByText("暂未获取到评论")).toBeVisible();
  await page.getByRole("button", { name: "返回", exact: true }).click();
  empty = true;
  await card.click();
  await expectPage(page.getByText("暂无评论")).toBeVisible();
  await expectPage(page.getByText("暂未获取到视频地址")).toBeVisible();
  empty = false;
  await page.getByRole("button", { name: "重新加载视频" }).click();
  await expectPage(page.getByText("视频加载失败，请打开原文播放视频")).toBeVisible();
});

test("详情可播放本地测试视频", async ({ web: { page, url } }) => {
  const entry = { id: "demo", title: "视频示例", type: "video", url: "https://www.xiaohongshu.com/explore/demo" };
  await page.route("**/navo/v1/feed?*", route => route.fulfill({ json: { sourceId: "xiaohongshu", entries: [entry] } }));
  await page.goto(url);
  const videoUrl = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(15);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const clip = new Promise<string>(resolve => {
      recorder.ondataavailable = event => resolve(URL.createObjectURL(event.data));
    });
    recorder.start();
    for (const color of ["red", "green", "blue"]) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    recorder.stop();
    stream.getTracks().forEach(track => track.stop());
    return clip;
  });
  await page.route("**/navo/v1/detail", route => route.fulfill({ json: {
    sourceId: "xiaohongshu", entry: { ...entry, videoUrl, commentStatus: "empty" },
  } }));
  await openSources(page);
  await expectPage(page.getByRole("img", { name: "视频", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "视频示例" }).click();
  const video = page.locator("video");
  await video.evaluate(async (element: HTMLVideoElement) => {
    element.muted = true;
    await element.play();
  });
  await expectPage.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0);
  await expectPage.poll(() => video.evaluate((element: HTMLVideoElement) => element.getVideoPlaybackQuality().totalVideoFrames)).toBeGreaterThan(0);
});

test("分阶段读取正文和头像，展开长评与楼中楼，分页去重", async ({ web: { page, url } }) => {
  const entry = { id: "thread", title: "评论示例", url: "https://www.xiaohongshu.com/explore/thread" };
  const avatarUrl = new URL("photo.svg", url).href;
  const sourceId = "xiaohongshu";
  const main = { id: "c1", author: "评论者", avatarUrl, content: "这是一条测试长评。".repeat(24),
    replies: [{ id: "r", content: "楼中楼回复", author: "回复者" }] };
  await page.route("**/photo.svg", route => route.fulfill({ contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><circle cx="15" cy="15" r="15" fill="teal"/></svg>' }));
  await page.route("**/navo/v1/feed?*", route => route.fulfill({ json: { sourceId, entries: [entry] } }));
  await page.route("**/navo/v1/detail", route => route.fulfill({ contentType: "application/x-ndjson",
    body: [JSON.stringify({ sourceId, entry: { ...entry, description: "正文" }, pendingComments: true }),
      JSON.stringify({ sourceId, entry: { ...entry, description: "正文", comments: [main], nextCursor: "first" } })].join("\n") }));
  let calls = 0;
  await page.route("**/navo/v1/comments", route => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({ sourceId, id: "thread", cursor: "first" });
    return route.fulfill({ json: { comments: [main, { id: "c2", content: "第二页" }] } });
  });
  await page.goto(url);
  await openSources(page);
  await page.getByRole("button", { name: entry.title }).click();
  const comments = page.getByRole("region", { name: "评论" });
  await expectPage(comments.locator("img")).toBeVisible();
  await expectPage.poll(() => comments.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(30);
  await comments.getByText("展开全文").click();
  await expectPage(comments.getByText("收起", { exact: true })).toBeVisible();
  await comments.getByText("查看 1 条回复").click();
  await expectPage(comments.getByText("楼中楼回复")).toBeVisible();
  expect(calls).toBe(0);
  await comments.getByText("加载更多评论").click();
  await expectPage(comments.getByText("第二页")).toBeVisible();
  await expectPage(comments.getByText("评论者", { exact: true })).toHaveCount(1);
  await expectPage(comments.getByText("加载更多评论")).toBeHidden();
  expect(calls).toBe(1);
});
