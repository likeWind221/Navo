import { expect as expectPage } from "@playwright/test";
import { expect } from "vitest";
import { test } from "./fixture.js";

test("设置通过 Host 测试、保存和清除 DeepSeek 配置", async ({ web: { page, url } }) => {
  const state = {
    provider: "deepseek", model: "deepseek-flash", baseUrl: "https://api.deepseek.com", hasApiKey: false,
  };
  const testedKeys: string[] = [];
  const savedInputs: unknown[] = [];
  await page.route("**/navo/v1/settings/model/test", async route => {
    const draft = route.request().postDataJSON();
    testedKeys.push(draft.apiKey);
    await route.fulfill({ json: { ok: true } });
  });
  await page.route("**/navo/v1/settings/model", async route => {
    const request = route.request();
    if (request.method() === "PUT") {
      savedInputs.push(request.postDataJSON());
      state.hasApiKey = true;
    } else if (request.method() === "DELETE") {
      state.hasApiKey = false;
    }
    await route.fulfill({ json: state });
  });
  await page.addInitScript(() => {
    localStorage.setItem("navo:model:deepseek:v1", JSON.stringify({ apiKey: "sk-test-deepseek" }));
  });
  await page.goto(url);

  const profile = page.getByRole("button", { name: "当前使用者" });
  const dialog = page.getByRole("dialog", { name: "设置" });
  const apiKey = dialog.getByLabel("API Key", { exact: true });

  await profile.click();
  await page.getByRole("menuitem", { name: "设置" }).click();
  await expectPage(dialog).toBeVisible();
  await expectPage(dialog.getByRole("button", { name: "模型接入" })).toHaveAttribute("aria-current", "page");
  await expectPage(dialog.locator('img[alt="DeepSeek"]')).toBeVisible();
  await expectPage(dialog.getByText("未配置", { exact: true })).toBeVisible();

  await expectPage(apiKey).toHaveValue("sk-test-deepseek");
  await dialog.getByRole("button", { name: "测试连接" }).click();
  await expectPage(page.getByRole("status")).toContainText("DeepSeek 连接测试通过");
  expect(testedKeys).toEqual(["sk-test-deepseek"]);
  await expectPage(dialog.getByText("未配置", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "保存配置" }).click();
  await expectPage(dialog.getByText("已配置", { exact: true })).toBeVisible();
  await expectPage(page.getByRole("status").filter({ hasText: "DeepSeek 模型配置已保存" })).toBeVisible();
  await expectPage(apiKey).toHaveValue("");
  await expectPage(apiKey).toHaveAttribute("placeholder", "••••••••");
  await expectPage(dialog.getByRole("button", { name: "显示 API Key" })).toBeDisabled();

  await page.keyboard.press("Escape");
  await expectPage(dialog).toBeHidden();
  await profile.click();
  await page.getByRole("menuitem", { name: "设置" }).click();
  await expectPage(dialog.getByText("已配置", { exact: true })).toBeVisible();
  await expectPage(apiKey).toHaveValue("");
  await expectPage(apiKey).toHaveAttribute("placeholder", "••••••••");

  await dialog.getByRole("button", { name: "保存配置" }).click();
  await expectPage(dialog.getByRole("button", { name: "清除配置" })).toBeEnabled();
  expect(savedInputs).toEqual([
    { provider: "deepseek", model: "deepseek-flash", apiKey: "sk-test-deepseek" },
    { provider: "deepseek", model: "deepseek-flash" },
  ]);

  await dialog.getByRole("button", { name: "清除配置" }).click();
  await expectPage(apiKey).toHaveValue("");
  await expectPage(apiKey).toHaveAttribute("placeholder", "sk-…");
  await expectPage(dialog.getByText("未配置", { exact: true })).toBeVisible();

  expect(await page.evaluate(() => localStorage.getItem("navo:model:deepseek:v1"))).toBeNull();
});
