import { expect as expectPage } from "@playwright/test";
import { expect } from "vitest";
import { artifactPath, test } from "./fixture.js";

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
