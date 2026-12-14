import { Buffer } from "node:buffer";
import { expect as expectPage } from "@playwright/test";
import { expect } from "vitest";
import { test } from "./fixture.js";

test("输入框支持附件、内容源和模型选择", async ({ web: { page, url } }) => {
  let queries = 0;
  page.on("request", request => {
    if (request.url().endsWith("/navo/v1/settings/model/catalog")) queries++;
  });
  await page.goto(url);

  const sourceTrigger = page.getByRole("button", { name: /选择内容源/ });
  const modelTrigger = page.getByRole("button", { name: /选择模型/ });
  const composer = page.getByRole("textbox", { name: "消息" });
  const send = page.getByRole("button", { name: "发送消息" });

  await expectPage(sourceTrigger).toContainText("自动");
  await expectPage(sourceTrigger.locator("svg.lucide-sparkles")).toBeVisible();
  await expectPage(modelTrigger.locator("img")).toBeVisible();
  await expectPage(send).toBeDisabled();

  await sourceTrigger.click();
  const sourceMenu = page.getByRole("menu", { name: "内容源" });
  await expectPage(sourceMenu).toBeVisible();
  const allSources = sourceMenu.getByRole("menuitemcheckbox", { name: /全部内容源/ });
  const automatic = sourceMenu.getByRole("menuitemcheckbox", { name: /自动/ });
  await expectPage(automatic).toHaveAttribute("aria-checked", "true");
  await expectPage(allSources).toHaveAttribute("aria-checked", "false");
  await allSources.click();
  await expectPage(automatic).toHaveAttribute("aria-checked", "false");
  await expectPage(allSources).toHaveAttribute("aria-checked", "true");
  await expectPage(sourceMenu.getByRole("menuitemcheckbox", { name: "小红书" })).toHaveAttribute("aria-checked", "true");
  await expectPage(sourceTrigger.locator("img")).toHaveCount(0);
  await expectPage(sourceMenu.getByText("待接入")).toHaveCount(3);

  await allSources.click();
  await expectPage(sourceTrigger).toHaveAttribute("aria-label", "选择内容源，当前 不指定来源");
  await expectPage(allSources).toHaveAttribute("aria-checked", "false");
  await sourceMenu.getByRole("menuitemcheckbox", { name: "小红书" }).click();
  await expectPage(sourceTrigger).toHaveAttribute("aria-label", "选择内容源，当前 小红书");
  const logo = sourceMenu.getByRole("menuitemcheckbox", { name: "小红书" }).locator("img");
  await expectPage(sourceTrigger.locator("img")).toHaveAttribute("src", (await logo.getAttribute("src"))!);
  await automatic.click();
  await expectPage(sourceTrigger.locator("img")).toHaveCount(0);
  await expectPage(sourceTrigger).toContainText("自动");
  await expectPage(sourceMenu.getByRole("menuitemcheckbox", { name: "小红书" })).toHaveAttribute("aria-checked", "false");

  await page.keyboard.press("Escape");
  await expectPage(sourceMenu).toBeHidden();
  await expectPage(sourceTrigger).toBeFocused();

  await modelTrigger.click();
  const modelMenu = page.getByRole("dialog", { name: "模型设置" });
  await expectPage(modelMenu).toBeVisible();
  await expectPage(modelMenu.getByRole("button", { name: "DeepSeek，已选择" })).toHaveAttribute("aria-pressed", "true");
  await expectPage(modelMenu.getByRole("button", { name: /DeepSeek V4 Pro/ })).toHaveAttribute("aria-pressed", "true");

  const slider = modelMenu.getByRole("slider", { name: "思考强度" });
  await expectPage(slider).toHaveAttribute("aria-valuemax", "1");
  await slider.press("ArrowLeft");
  await expectPage(slider).toHaveAttribute("aria-valuetext", "低");
  await modelMenu.getByRole("button", { name: /DeepSeek Flash/ }).click();
  await expectPage(slider).toHaveAttribute("aria-valuemax", "2");
  await expectPage(modelMenu.locator("img")).toHaveCount(1);
  const track = await slider.boundingBox();
  if (!track) throw new Error("Missing slider");
  const y = track.y + track.height / 2;
  await page.mouse.move(track.x + 11, y);
  await page.mouse.down();
  await page.mouse.move(track.x + track.width - 11, y, { steps: 5 });
  await expectPage(slider).toHaveAttribute("aria-valuenow", "0");
  await page.mouse.up();
  await page.mouse.click(track.x + track.width / 2, y);
  await expectPage(slider).toHaveAttribute("aria-valuetext", "高");
  expect(queries).toBe(1);
  await expectPage(slider).toHaveAttribute("aria-valuenow", "1");
  await slider.press("End");
  await expectPage(slider).toHaveAttribute("aria-valuetext", "最高");
  await modelMenu.getByRole("button", { name: /DeepSeek V4 Pro/ }).click();
  await expectPage(slider).toHaveAttribute("aria-valuetext", "高");
  await modelMenu.getByRole("button", { name: /DeepSeek Flash/ }).click();
  await slider.press("End");
  await expectPage(modelTrigger).toContainText("最高");
  await expectPage(modelTrigger).not.toContainText("思考");
  await page.keyboard.press("Escape");
  await expectPage(modelMenu).toBeHidden();
  await expectPage(modelTrigger).toHaveAttribute("aria-label", "选择模型，当前 DeepSeek Flash，思考强度最高");
  expect(await page.evaluate(() => localStorage.getItem("navo:chat:model:v1"))).toBe(
    JSON.stringify({ provider: "deepseek", model: "deepseek-flash", thinking: "max" }),
  );

  await page.locator('input[type="file"]').setInputFiles({
    name: "检索需求.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("navo"),
  });
  const attachment = page.getByRole("list", { name: "待发送附件" });
  await expectPage(attachment.getByText("检索需求.pdf")).toBeVisible();
  await attachment.getByRole("button", { name: "移除附件 检索需求.pdf" }).click();
  await expectPage(attachment).toHaveCount(0);

  await composer.fill("帮我找一些多模态检索的资料");
  await expectPage(send).toBeEnabled();
  await composer.fill("");
  await expectPage(send).toBeDisabled();
});

test("模型目录失败后重试并替换失效选择", async ({ web: { page, url } }) => {
  await page.addInitScript(() => localStorage.setItem("navo:chat:model:v1",
    JSON.stringify({ provider: "old", model: "removed", thinking: "max" })));
  await page.route("**/navo/v1/settings/model/catalog", route => route.abort(), { times: 1 });
  await page.goto(url);
  await page.getByRole("button", { name: "重试加载模型" }).click();
  await expectPage(page.getByRole("button", { name: /选择模型，当前 DeepSeek V4 Pro，思考强度高/ })).toBeVisible();
});

test("优先恢复后端选择并在点击档位时保存，无需发送消息", async ({ web: { page, url } }) => {
  const choice = { provider: "deepseek", model: "new", thinking: "future" };
  await page.route("**/navo/v1/settings/model/catalog", route => route.fulfill({ json: {
    current: { provider: "deepseek", model: "new", hasApiKey: true },
    choice,
    providers: [{ id: "deepseek", name: "DeepSeek", models: [{
      id: "new", name: "New", description: "", defaultThinking: "low",
      thinking: [{ value: "low", label: "低" }, { value: "future", label: "新档" }],
    }] }],
  } }));
  await page.addInitScript(() => localStorage.setItem("navo:chat:model:v1",
    JSON.stringify({ provider: "deepseek", model: "new", thinking: "low" })));
  await page.goto(url);
  await page.getByRole("button", { name: /选择模型，当前 New，思考强度新档/ }).click();
  const saved = page.waitForRequest("**/navo/v1/settings/model/choice");
  await page.getByRole("slider", { name: "思考强度" }).click({ position: { x: 8, y: 14 } });
  expect((await saved).postDataJSON()).toEqual({ ...choice, thinking: "low" });
});
