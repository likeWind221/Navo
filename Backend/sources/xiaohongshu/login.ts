import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { BrowserContext, Locator, Page } from "playwright";
import { SourceError } from "../contract.js";
import { closeBrowser, getContext, loginImage, writeSession } from "./browser.js";

const exploreUrl = "https://www.xiaohongshu.com/explore";
const loginTimeoutMs = 300_000;

export async function loginXiaohongshu(signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  const context = await getContext(false);
  const cancel = () => { void closeBrowser().catch(() => undefined); };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    const page = context.pages()[0] ?? await context.newPage();
    page.setDefaultTimeout(30_000);
    page.setDefaultNavigationTimeout(30_000);

    await page.goto(exploreUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2_000);
    await page.bringToFront().catch(() => undefined);

    if (await isLoggedIn(page)) {
      await writeSession("authorized", await readAccountName(page));
      console.log("小红书已登录，无需扫码。");
      return;
    }

    await showQrcode(page);
    const initialSession = await sessionCookieValue(context);
    let lastSource: string | undefined;
    let lastQrSeenAt = Date.now();
    let lastCookieCheck = 0;
    let cookieChangedAt: number | undefined;
    let reloaded = false;
    const deadline = Date.now() + loginTimeoutMs;

    while (Date.now() < deadline) {
      if (await isLoggedIn(page)) {
        await writeSession("authorized", await readAccountName(page));
        console.log("小红书登录成功，会话已保存。");
        return;
      }

      const qrcode = page.locator(".login-container .qrcode-img");
      if (await qrcode.isVisible().catch(() => false)) {
        lastQrSeenAt = Date.now();
        const source = await qrcode.getAttribute("src").catch(() => null);
        if (source && source !== lastSource) {
          await saveQrcode(qrcode, source);
          console.log(`二维码已更新，请以浏览器窗口中的最新二维码为准：${loginImage}`);
          lastSource = source;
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
          await writeSession("authorized", await readAccountName(page));
          console.log("小红书登录成功，会话已保存。");
          return;
        }
        await showQrcode(page);
      }

      await page.waitForTimeout(1_000);
    }

    throw new SourceError("source_timeout");
  } finally {
    signal?.removeEventListener("abort", cancel);
    await closeBrowser();
  }
}

async function showQrcode(page: Page): Promise<void> {
  if (await isLoggedIn(page)) return;

  const qrcode = page.locator(".login-container .qrcode-img");
  if (await qrcode.isVisible().catch(() => false)) {
    const source = await qrcode.getAttribute("src").catch(() => null);
    if (source) {
      await saveQrcode(qrcode, source);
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
  if (source) await saveQrcode(qrcode, source);
  console.log(`请使用小红书 App 扫码：${loginImage}`);
}

async function isLoggedIn(page: Page): Promise<boolean> {
  const channel = page.locator(".main-container .user .link-wrapper .channel");
  const status = await page.evaluate(() => {
    const state = (globalThis as any).__INITIAL_STATE__;
    const user = state?.user;
    const info = user?.userInfo?.value !== undefined ? user.userInfo.value : user?.userInfo;
    if (typeof info?.guest === "boolean") return !info.guest;
    return undefined;
  }).catch(() => undefined);
  if (status !== undefined) return status;
  return await channel.getAttribute("href", { timeout: 500 }).catch(() => null)
    .then(href => href?.startsWith("/user/profile/") === true);
}

export async function readAccountName(page: Page): Promise<string | undefined> {
  return page.evaluate(() => {
    const state = (globalThis as any).__INITIAL_STATE__;
    const user = state?.user;
    const info = user?.userInfo?.value !== undefined ? user.userInfo.value : user?.userInfo;
    const nickname = info?.nickname ?? info?.nickName ?? info?.nick_name;
    return typeof nickname === "string" && nickname.trim() ? nickname.trim() : undefined;
  }).catch(() => undefined);
}

async function sessionCookieValue(context: BrowserContext): Promise<string | undefined> {
  const cookies = await context.cookies("https://www.xiaohongshu.com").catch(() => []);
  const values = cookies
    .filter((cookie) => cookie.name === "web_session" && cookie.value)
    .map((cookie) => cookie.value)
    .sort();
  return values.length > 0 ? values.join("|") : undefined;
}

async function saveQrcode(qrcode: Locator, source: string): Promise<void> {
  await mkdir(dirname(loginImage), { recursive: true });

  if (source.startsWith("data:image/")) {
    const data = source.slice(source.indexOf(",") + 1);
    await writeFile(loginImage, Buffer.from(data, "base64"));
    return;
  }

  await qrcode.screenshot({ path: loginImage });
}
