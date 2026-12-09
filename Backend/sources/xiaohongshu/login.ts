import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { BrowserContext, Locator, Page } from "playwright";
import { launchProfile, loginImage, writeSession } from "./browser.js";

const exploreUrl = "https://www.xiaohongshu.com/explore";
const loginTimeoutMs = 300_000;

export async function loginXiaohongshu(): Promise<void> {
  const context = await launchProfile(false);
  const page = context.pages()[0] ?? await context.newPage();
  page.setDefaultTimeout(30_000);
  page.setDefaultNavigationTimeout(30_000);

  try {
    await page.goto(exploreUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2_000);
    await page.bringToFront().catch(() => undefined);

    if (await isLoggedIn(page)) {
      await writeSession("authorized");
      console.log("小红书已登录，无需扫码。");
      return;
    }

    await showQrcode(page);
    const initialSession = await sessionCookieValue(context);
    let lastSource: string | undefined;
    let lastSavedAt = 0;
    let lastQrSeenAt = Date.now();
    let lastCookieCheck = 0;
    let cookieChangedAt: number | undefined;
    let reloaded = false;
    const deadline = Date.now() + loginTimeoutMs;

    while (Date.now() < deadline) {
      if (await isLoggedIn(page)) {
        await writeSession("authorized");
        console.log("小红书登录成功，会话已保存。");
        return;
      }

      const qrcode = page.locator(".login-container .qrcode-img");
      if (await qrcode.isVisible().catch(() => false)) {
        lastQrSeenAt = Date.now();
        const source = await qrcode.getAttribute("src").catch(() => null);
        if (source && (source !== lastSource || Date.now() - lastSavedAt > 3_000)) {
          await saveQrcode(page, qrcode, source);
          if (source !== lastSource) {
            console.log(`二维码已更新，请以浏览器窗口中的最新二维码为准：${loginImage}`);
          }
          lastSource = source;
          lastSavedAt = Date.now();
        }
      } else if (Date.now() - lastQrSeenAt > 5_000) {
        await showQrcode(page);
        lastQrSeenAt = Date.now();
      }

      if (!reloaded && Date.now() - lastCookieCheck > 2_000) {
        lastCookieCheck = Date.now();
        const currentSession = await sessionCookieValue(context);
        if (currentSession && currentSession !== initialSession && cookieChangedAt === undefined) {
          cookieChangedAt = Date.now();
          console.log("检测到登录 Cookie 变化，等待页面更新...");
        }
      }

      if (!reloaded && cookieChangedAt !== undefined && Date.now() - cookieChangedAt > 15_000) {
        reloaded = true;
        console.log("页面状态仍未更新，正在刷新登录状态...");
        await page.reload({ waitUntil: "domcontentloaded" }).catch(() => undefined);
        await page.waitForTimeout(1_500);
        if (await isLoggedIn(page)) {
          await writeSession("authorized");
          console.log("小红书登录成功，会话已保存。");
          return;
        }
        await showQrcode(page);
      }

      await page.waitForTimeout(1_000);
    }

    throw new Error("登录超时，请重新运行 pnpm run login");
  } finally {
    await context.close().catch(() => undefined);
  }
}

async function showQrcode(page: Page): Promise<void> {
  if (await isLoggedIn(page)) return;

  const qrcode = page.locator(".login-container .qrcode-img");
  if (await qrcode.isVisible().catch(() => false)) {
    const source = await qrcode.getAttribute("src").catch(() => null);
    if (source) {
      await saveQrcode(page, qrcode, source);
      console.log(`请使用小红书 App 扫码：${loginImage}`);
    }
    return;
  }

  await page.locator(".main-container .user .link-wrapper .channel, .login-btn").first()
    .click({ timeout: 5_000 })
    .catch(() => undefined);
  await page.waitForTimeout(1_000);
  await qrcode.waitFor({ state: "visible", timeout: 15_000 });
  const source = await qrcode.getAttribute("src").catch(() => null);
  if (source) await saveQrcode(page, qrcode, source);
  console.log(`请使用小红书 App 扫码：${loginImage}`);
}

async function isLoggedIn(page: Page): Promise<boolean> {
  const channel = page.locator(".main-container .user .link-wrapper .channel");
  if (await channel.count().catch(() => 0) > 0) return true;
  return page.evaluate(() => {
    const state = (globalThis as any).__INITIAL_STATE__;
    const user = state?.user;
    const info = user?.userInfo?.value !== undefined ? user.userInfo.value : user?.userInfo;
    return Boolean(info && !info.guest);
  }).catch(() => false);
}

async function sessionCookieValue(context: BrowserContext): Promise<string | undefined> {
  const cookies = await context.cookies("https://www.xiaohongshu.com").catch(() => []);
  const values = cookies
    .filter((cookie) => cookie.name === "web_session" && cookie.value)
    .map((cookie) => cookie.value)
    .sort();
  return values.length > 0 ? values.join("|") : undefined;
}

async function saveQrcode(page: Page, qrcode: Locator, source: string): Promise<void> {
  await mkdir(dirname(loginImage), { recursive: true });

  if (source.startsWith("data:image/")) {
    const data = source.slice(source.indexOf(",") + 1);
    await writeFile(loginImage, Buffer.from(data, "base64"));
    return;
  }

  if (source.startsWith("http")) {
    const response = await page.request.get(source).catch(() => undefined);
    if (response?.ok()) {
      await writeFile(loginImage, await response.body());
      return;
    }
  }

  await qrcode.screenshot({ path: loginImage });
}
