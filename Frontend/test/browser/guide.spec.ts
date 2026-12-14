import { expect } from "@playwright/test";
import { browserTest } from "./fixture.js";

const test = browserTest("integration", { firstVisit: true });

test("跳过引导后仍需配置模型，可从设置重新进入内容源引导", async ({ web: { page, url } }) => {
  const current = { provider: "deepseek", model: "deepseek-flash", baseUrl: "https://api.deepseek.com", hasApiKey: false };
  await page.route("**/navo/v1/settings/model", route => route.fulfill({ json: current }));
  await page.route("**/navo/v1/settings/model/catalog", route => route.fulfill({ json: {
    current,
    providers: [{ id: "deepseek", name: "DeepSeek", models: [
      { id: current.model, name: "Flash", description: "", thinking: [], defaultThinking: "" },
    ] }],
  } }));
  await page.route("**/navo/v1/sources", route => route.fulfill({ json: { sources: [
    { id: "xiaohongshu", name: "小红书", status: "not-connected", capabilities: ["login"] },
  ] } }));
  await page.route("**/navo/v1/chat/threads**", route => route.fulfill({ json: { threads: [], hasMore: false } }));
  await page.goto(url);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("跳过").click();
  await page.reload();
  await expect(button("跳过")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "消息", exact: true })).toBeDisabled();
  await button("配置模型").click();
  await button("使用引导").click();
  await button("下一步").click();
  await expect(page.getByRole("heading", { name: "接入 AI 模型" })).toBeVisible();
  await button("下一步").click();
  await expect(button("扫码登录")).toBeVisible();
  await button("下一步").click();
  await expect(button("AI 模型 未配置")).toBeVisible();
  await button("上一步").click();
  await expect(button("扫码登录")).toBeVisible();
  await button("跳过").click();
  await button("内容源").click();
  await expect(button("扫码登录")).toBeVisible();
});
