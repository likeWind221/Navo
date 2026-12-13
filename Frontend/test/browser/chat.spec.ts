import { expect as expectPage } from "@playwright/test";
import { expect } from "vitest";
import { artifactPath, test } from "./fixture.js";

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
