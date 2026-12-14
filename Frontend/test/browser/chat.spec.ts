import { expect as expectPage } from "@playwright/test";
import { expect } from "vitest";
import { artifactPath, browserTest, test } from "./fixture.js";

test("流式回复与历史回放均可展开摘要和工具结果，窄屏可读", async ({ web: { page, url } }) => {
  const parts = [
    { type: "summary", text: "正在核对" },
    { type: "summary", text: "候选房价。" },
    { type: "tool-call", id: "c1", name: "search", args: { query: "杭州民宿" } },
    { type: "tool-result", id: "c1", name: "search", result: { count: 2 } },
    { type: "reasoning", text: "片段 A" },
    { type: "reasoning", text: "片段 B" },
    { type: "text", text: "## 杭州" },
    { type: "text", text: "民宿\n\n|地点|价格|\n|---|---|\n|西湖|380|\n\n$x^2$\n\n    " + "abc".repeat(100) },
  ];
  await page.route("**/navo/v1/chat/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/threads")) return route.fulfill({ json: route.request().method() === "POST"
      ? { id: "new" } : { threads: [{ id: "saved", title: "回放" }], hasMore: false } });
    if (path.endsWith("/messages")) return route.fulfill({ json: {
      messages: [{ id: "m1", role: "assistant", content: { parts } }], hasMore: false,
    } });
    const events = [{ type: "start" }, ...parts, { type: "end", status: "completed" }];
    return route.fulfill({ contentType: "text/event-stream",
      body: events.map(({ type, ...data }) => "event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n").join("") });
  });
  await page.goto(url);
  const composer = page.getByRole("textbox", { name: "消息" });
  await composer.fill("帮我看看杭州民宿");
  await composer.press("Enter");
  for (const mode of ["stream", "history"]) {
    if (mode === "history") {
      await page.getByRole("button", { name: "Chat", exact: true }).click();
      await page.getByRole("button", { name: "回放" }).click();
      await page.getByRole("button", { name: "收起侧边栏" }).click();
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await expectPage(page.getByRole("heading", { name: "杭州民宿" })).toBeVisible();
    const summary = page.getByRole("button", { name: "思考摘要" });
    await expectPage(summary).toHaveAttribute("aria-expanded", "false");
    await summary.click();
    await expectPage(page.getByText("正在核对候选房价。")).toBeVisible();
    await page.locator("summary").filter({ hasText: "search" }).click();
    await expectPage(page.locator("details pre").last()).toContainText('"count": 2');
    const thought = page.getByRole("button", { name: mode === "history" ? "思考过程" : /思考.*秒/ });
    await expectPage(thought).toHaveAttribute("aria-expanded", "false");
    await thought.click();
    await expectPage(page.getByText("片段 A片段 B")).toBeVisible();
    await expectPage(page.getByRole("table")).toBeVisible();
    await expectPage(page.locator(".katex")).toBeVisible();
    const transcript = page.getByLabel("对话消息");
    expect(await transcript.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    await page.screenshot({ animations: "disabled", path: artifactPath("chat-" + mode + ".png") });
  }
});

test("聊天显示模型配置失败并保留草稿，流式失败时保留部分回复", async ({ web: { page, url } }) => {
  let configured = false;
  await page.route(url => url.pathname === "/navo/v1/chat/threads", route => route.request().method() === "POST"
    ? route.fulfill({ status: 201, json: { id: "test-thread" } })
    : route.fulfill({ json: { threads: [], hasMore: false } }));
  await page.route("**/navo/v1/chat/threads/*/turns/*", route => configured
    ? route.fulfill({
      contentType: "text/event-stream",
      body: 'event: text\ndata: {"text":"部分回复"}\n\nevent: end\ndata: {"status":"failed","code":"model-rate-limited","message":"模型请求过于频繁。"}\n\n',
    })
    : route.fulfill({ status: 409, json: { code: "model-not-configured", message: "请先配置模型。" } }));
  await page.goto(url);
  const composer = page.getByRole("textbox", { name: "消息" });
  await composer.fill("推荐搜索关键词");
  await composer.press("Enter");
  await expectPage(page.getByRole("alert")).toHaveText("请先配置模型。");
  await expectPage(composer).toHaveValue("推荐搜索关键词");
  configured = true;
  await composer.press("Enter");
  await expectPage(page.getByRole("alert")).toHaveText("模型请求过于频繁。");
  await expectPage(page.getByText("部分回复", { exact: true })).toBeVisible();
});

test("Chat 和内容源共用侧栏展开状态，历史会话可打开并继续追问", async ({ web: { page, url } }) => {
  let threadCreations = 0;
  const prompts: string[] = [];
  const threads = [{ id: "saved-thread", title: "已有会话" }];
  await page.route("**/navo/v1/chat/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/threads") && request.method() === "POST") {
      threadCreations++;
      threads.unshift({ id: "test-thread", title: request.postDataJSON().title as string });
      await route.fulfill({ status: 201, json: { id: "test-thread" } });
      return;
    }
    if (path.endsWith("/threads")) {
      await route.fulfill({ json: { threads, hasMore: false } });
      return;
    }
    if (path.endsWith("/saved-thread/messages")) {
      const older = new URL(request.url()).searchParams.get("page") === "1";
      await route.fulfill({ json: {
        hasMore: !older,
        messages: [{
          id: older ? "old-prompt" : "old-reply",
          role: older ? "user" : "assistant",
          content: { format: 2, parts: [{ type: "text", text: older ? "早些时候的问题" : "已经保存的回复" }] },
        }],
      } });
      return;
    }
    expect(path).toMatch(/\/(saved-thread|test-thread)\/turns\/[a-f\d-]{36}$/u);
    expect(request.method()).toBe("POST");
    expect(request.postDataJSON().source).toBe(prompts.length ? "xiaohongshu" : "auto");
    expect(request.postDataJSON().choice).toEqual({ provider: "deepseek", model: "deepseek-v4-pro", thinking: "high" });
    prompts.push(request.postDataJSON().message as string);
    await route.fulfill({
      contentType: "text/event-stream",
      body: [
        'event: text\ndata: {"text":"建议关键词："}\n\n',
        'event: text\ndata: {"text":"多模态检索"}\n\n',
        'event: end\ndata: {"status":"completed"}\n\n',
      ].join(""),
    });
  });
  await page.goto(url);

  const source = page.getByRole("button", { name: "内容源", exact: true });
  const chat = page.getByRole("button", { name: "Chat", exact: true });
  expect((await chat.boundingBox())!.y).toBeLessThan((await source.boundingBox())!.y);
  await chat.click();
  const chatPage = page.getByRole("main", { name: "Agent 聊天" });
  const history = page.getByRole("navigation", { name: "会话列表" });
  const saved = history.getByRole("button", { name: "已有会话" });
  await expectPage(chat).toHaveAttribute("aria-expanded", "true");
  await saved.click();
  await expectPage(saved).toHaveAttribute("aria-current", "true");
  await expectPage(chatPage.getByText("已经保存的回复", { exact: true })).toBeVisible();
  await chatPage.getByRole("button", { name: "加载更早的消息" }).click();
  await expectPage(chatPage.getByText("早些时候的问题", { exact: true })).toBeVisible();
  const composer = chatPage.getByRole("textbox", { name: "消息" });
  await composer.fill("继续刚才的话题");
  const resumed = page.waitForResponse(response => response.url().includes("/saved-thread/turns/"));
  await composer.press("Enter");
  await resumed;
  await expectPage(chatPage.getByText("建议关键词：多模态检索", { exact: true })).toBeVisible();
  await source.click();
  await expectPage(source).toHaveAttribute("aria-expanded", "true");
  await expectPage(page.getByRole("navigation", { name: "内容源列表" })).toBeVisible();

  await page.getByRole("button", { name: "收起侧边栏" }).click();
  await expectPage(source).toHaveAttribute("aria-expanded", "false");
  await expectPage(source).toHaveAttribute("aria-current", "page");
  await expectPage(source).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await chat.click();
  await expectPage(chatPage).toBeVisible();
  await expectPage(chat).toHaveAttribute("aria-expanded", "false");
  await expectPage(source).not.toHaveAttribute("aria-current");
  await expectPage(chat).toHaveAttribute("aria-current", "page");
  await page.mouse.move(500, 200);
  await expectPage(source).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.getByRole("button", { name: "展开侧边栏" }).click();
  await page.getByRole("button", { name: "新对话", exact: true }).click();
  await page.getByRole("button", { name: /选择内容源/ }).click();
  await page.getByRole("menuitemcheckbox", { name: "小红书" }).click();
  await page.keyboard.press("Escape");
  await composer.fill("帮我整理检索关键词");
  await composer.press("Enter");
  await expectPage(chatPage.getByText("建议关键词：多模态检索", { exact: true })).toBeVisible();
  await source.click();
  await expectPage(page.getByRole("searchbox")).toBeVisible();
  await expectPage(source).toHaveAttribute("aria-current", "page");
  await chat.click();
  await expectPage(chatPage.getByText("建议关键词：多模态检索", { exact: true })).toBeVisible();
  await composer.fill("再给一组");
  await chatPage.getByRole("button", { name: "发送消息" }).click();
  await expectPage(chatPage.getByText("建议关键词：多模态检索", { exact: true })).toHaveCount(2);
  await expectPage(history.getByRole("button", { name: "帮我整理检索关键词" })).toBeVisible();
  expect(threadCreations).toBe(1);
  expect(prompts).toEqual(["继续刚才的话题", "帮我整理检索关键词", "再给一组"]);
  await page.screenshot({ animations: "disabled", path: artifactPath("chat-entry.png") });

  await page.setViewportSize({ width: 390, height: 830 });
  await source.click();
  await expectPage(source).toHaveAttribute("aria-expanded", "true");
  await expectPage(page.getByRole("searchbox")).toBeVisible();
  await chat.click();
  await expectPage(chat).toHaveAttribute("aria-expanded", "true");
  await saved.click();
  await expectPage(chat).toHaveAttribute("aria-expanded", "false");
  await expectPage(composer).toBeVisible();
  await expectPage(chatPage.getByText("已经保存的回复", { exact: true })).toBeVisible();
  await page.mouse.move(280, 360);
  await page.screenshot({ animations: "disabled", path: artifactPath("chat-mobile.png") });
});

browserTest("integration")("推荐卡片在流式回复与窄屏历史中保持顺序，仅点击时读取详情并恢复会话", async ({ web: { page, url } }) => {
  const post = {
    type: "post", version: 1, capturedAt: "2026-12-13T13:00:00Z",
    entry: {
      sourceId: "xiaohongshu", id: "p1", title: "杭州两天一夜，西湖边的实住记录", type: "note",
      author: { name: "阿七的旅行日记" }, stats: { likes: 1268 }, publishedAt: "2026-11-20",
      cover: new URL("/src/discover/covers.webp", url).href, url: "https://example.org/1",
    },
  };
  const parts = [
    { type: "text", text: "候选记录\n\n".repeat(24) + "这两篇都有实际入住记录。\n\n**1）" },
    { ...post, ref: "P12", entry: { ...post.entry, summary: "从酒店走到西湖只要五分钟，早上沿着湖边散步，路过一家开了很多年的小面馆。房间朝向小院，晚上很安静，周末两人入住一晚花了三百多元。" } },
    { type: "text", text: "**\n推荐理由：离湖很近。\n\n**2）" },
    { ...post, ref: "P3", entry: { ...post.entry, id: "p2", title: "灵隐附近的周末民宿", type: "video",
      cover: "https://example.org/broken", url: "https://example.org/2", author: { name: "周末旅行日记".repeat(8) } } },
    { type: "text", text: "**\n推荐理由：环境好。\n\n- P12 是逐时段路线。\n- P3 更适合慢游。\n\n我推荐 **" },
    { ...post, ref: "P12", display: "inline" },
    { type: "text", text: "**。\n\n只有 P12 有：湖景。用 P3 的票价。ThinkPad P3 型号，停车场 P12。\n\n`P12 是代码` 和 [P3 是链接](https://example.org)。\n\n第一篇列出了住宿费用，第二篇可以看到房间实景。" + "\n\n路线说明".repeat(28) },
  ];
  await page.route("**/navo/v1/sources", route => route.fulfill({ json: { sources: [] } }));
  const requests: string[] = [];
  await page.route("**/navo/v1/detail", route => {
    const input = route.request().postDataJSON();
    if (input.id === "p2") return route.fulfill({ contentType: "application/x-ndjson",
      body: JSON.stringify({ error: "source_login_required" }) + "\n" });
    expect(input).toEqual({ sourceId: "xiaohongshu", id: "p1" });
    return route.fulfill({ json: { sourceId: input.sourceId, entry: {
      ...post.entry, description: "步行到湖边只要五分钟。", images: [post.entry.cover], commentStatus: "empty",
    } } });
  });
  page.on("request", request => {
    if (/\/navo\/v1\/(feed|search|detail|comments)\b/u.test(request.url())) requests.push(request.url());
  });
  await page.route("https://example.org/**", route => route.abort());
  await page.route("**/navo/v1/chat/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/threads")) return route.fulfill({ json: route.request().method() === "POST"
      ? { id: "new" } : { threads: [{ id: "saved", title: "回放" }], hasMore: false } });
    if (path.endsWith("/messages")) return route.fulfill({ json: {
      messages: [{ id: "m", role: "assistant", content: { parts } }], hasMore: false,
    } });
    const events = [{ type: "start" }, ...parts, { type: "end", status: "completed" }];
    return route.fulfill({ contentType: "text/event-stream",
      body: events.map(({ type, ...data }) => "event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n").join("") });
  });
  await page.goto(url);
  const composer = page.getByRole("textbox", { name: "消息" });
  await composer.fill("杭州周末住哪里？");
  await composer.press("Enter");
  const transcript = page.getByLabel("对话消息");
  for (const mode of ["stream", "history"]) {
    if (mode === "history") {
      await page.getByRole("button", { name: "Chat", exact: true }).click();
      await page.getByRole("button", { name: "回放" }).click();
      await page.getByRole("button", { name: "收起侧边栏" }).click();
      await page.setViewportSize({ width: 390, height: 844 });
    }
    const cards = transcript.getByRole("article");
    await expectPage(cards).toHaveCount(2);
    await expectPage(transcript).not.toContainText(/P12 是逐|P3 更|只有 P12|用 P3|\[\[post:/u);
    await expectPage(transcript).toContainText("ThinkPad P3 型号，停车场 P12。");
    await expectPage(transcript.locator("code")).toHaveText("P12 是代码");
    await expectPage(transcript.getByRole("link", { name: "P3 是链接" })).toBeVisible();
    await expectPage(transcript).toHaveText(/实际入住记录。.*西湖边.*灵隐附近.*房间实景。/su);
    await expectPage(transcript).not.toContainText("**");
    await expectPage(transcript.locator("strong").filter({ hasText: "1）" })).toHaveCount(1);
    await expectPage(transcript.locator("strong article, p article")).toHaveCount(0);
    await expectPage(transcript.locator("li button")).toHaveCount(2);
    const inline = transcript.locator("strong button");
    await expectPage(inline).toHaveText(post.entry.title);
    await expectPage(cards.first()).toContainText("小红书");
    await expectPage(cards.first()).toContainText("阿七的旅行日记");
    await expectPage(cards.first()).toContainText("1,268 次点赞");
    await expectPage(cards.last().getByLabel("视频")).toBeVisible();
    await expectPage(cards.last().locator("img")).toHaveCount(1);
    await expectPage(cards.first().locator("img[width=\"18\"]")).toBeVisible();
    await expectPage(cards.first()).toContainText("从酒店走到西湖");
    await expectPage(cards.first().locator("img").first()).toBeVisible();
    expect(await transcript.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    await composer.fill("还有附近的餐厅吗");
    await cards.first().evaluate(node => node.scrollIntoView({ block: "center" }));
    await transcript.screenshot({ animations: "disabled", path: artifactPath("recommendations-" + mode + ".png") });
    await inline.evaluate(node => node.scrollIntoView({ block: "center" }));
    await transcript.screenshot({ animations: "disabled", path: artifactPath("inline-" + mode + ".png") });
    await cards.first().evaluate(node => node.scrollIntoView({ block: "center" }));
    const trigger = mode === "history" ? inline : cards.first().getByRole("button", { name: post.entry.title });
    await trigger.focus();
    const top = await transcript.evaluate(node => node.scrollTop);
    expect(top).toBeGreaterThan(0);
    expect(requests.length).toBe(mode === "stream" ? 0 : 2);
    await trigger.press("Enter");
    const reader = page.getByRole("main", { name: "推荐帖子" });
    await expectPage(reader.getByText("步行到湖边只要五分钟。")).toBeVisible();
    await expectPage(reader.getByRole("link", { name: "打开原文" })).toHaveAttribute("href", post.entry.url);
    await expectPage(composer).toBeHidden();
    await page.screenshot({ animations: "disabled", path: artifactPath("recommendations-reader-" + mode + ".png") });
    await page.keyboard.press("Escape");
    await expectPage(trigger).toBeFocused();
    expect(await transcript.evaluate(node => node.scrollTop)).toBe(top);
    await expectPage(composer).toHaveValue("还有附近的餐厅吗");
    await cards.last().getByRole("button").click();
    await expectPage(reader.getByRole("alert")).toContainText("重新登录");
    await reader.getByRole("button", { name: "返回", exact: true }).click();
    await expectPage(cards).toHaveCount(2);
  }
  expect(requests.map(value => new URL(value).pathname)).toEqual(Array(4).fill("/navo/v1/detail"));
});

browserTest("integration")("阅读时继续接收回复，切换会话退出详情", async ({ web: { page, url } }) => {
  await page.route("**/navo/v1/sources", route => route.fulfill({ json: { sources: [] } }));
  await page.route("**/navo/v1/chat/**", route => route.fulfill({ json:
    route.request().method() === "POST" ? { id: "new" } : route.request().url().includes("/messages")
      ? { messages: [{ id: "old", role: "assistant", content: { parts: [{ type: "text", text: "之前的回答" }] } }], hasMore: false }
      : { threads: [{ id: "old", title: "另一个会话" }], hasMore: false } }));
  const entry = { sourceId: "xiaohongshu", id: "n1", title: "周末漫步", type: "note", url: "https://example.org/n1" };
  await page.route("**/navo/v1/detail", route => route.fulfill({ json: {
    sourceId: entry.sourceId, entry: { ...entry, description: "沿湖散步", commentStatus: "empty" },
  } }));
  await page.addInitScript(item => {
    const original = window.fetch;
    window.fetch = (input, options) => {
      const path = input instanceof Request ? input.url : String(input);
      if (!path.includes("/turns/")) return original(input, options);
      const stream = new ReadableStream({
        start(controller) {
          function emit(type: string, data: object) {
            controller.enqueue(new TextEncoder().encode("event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n"));
          }
          emit("start", {});
          emit("post", { version: 1, capturedAt: new Date().toISOString(), entry: item });
          window.addEventListener("finish-turn", () => {
            emit("text", { text: "读帖期间收到的推荐理由" });
            emit("end", { status: "completed" });
            controller.close();
          }, { once: true });
        },
      });
      return Promise.resolve(new Response(stream, { headers: { "Content-Type": "text/event-stream" } }));
    };
  }, entry);
  await page.goto(url);
  const composer = page.getByRole("textbox", { name: "消息" });
  await composer.fill("周末去哪儿");
  await composer.press("Enter");
  const card = page.getByRole("button", { name: entry.title });
  await card.click();
  const reader = page.getByRole("main", { name: "推荐帖子" });
  await expectPage(reader.getByText("沿湖散步")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-turn")));
  const reason = page.getByText("读帖期间收到的推荐理由");
  await expectPage(reason).toBeAttached();
  await expectPage(reader).toBeVisible();
  await page.keyboard.press("Escape");
  await expectPage(reason).toBeVisible();
  await card.click();
  await expectPage(reader).toBeVisible();
  await page.getByRole("button", { name: "另一个会话" }).click();
  await expectPage(reader).toHaveCount(0);
  await expectPage(page.getByText("之前的回答")).toBeVisible();
});
