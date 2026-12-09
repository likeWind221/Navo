import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import type { SourceStatus } from "../contract.js";

const root = join(homedir(), ".navo", "sources", "xiaohongshu");
export const profileDir = process.env.NAVO_XHS_PROFILE?.trim() || join(root, "profile");

const proxyServer = process.env.NAVO_XHS_PROXY?.trim() || "direct://";

const dataDir = dirname(profileDir);
export const sessionFile = join(dataDir, "session.json");
export const loginImage = join(dataDir, "login.png");

let contextPromise: Promise<BrowserContext> | undefined;

export async function launchProfile(headless: boolean): Promise<BrowserContext> {
  await mkdir(profileDir, { recursive: true });
  return chromium.launchPersistentContext(profileDir, {
    headless,
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
    viewport: { width: 1440, height: 900 },
    args: [`--proxy-server=${proxyServer}`, "--disable-blink-features=AutomationControlled"],
  });
}

export function isHeadless(): boolean {
  return process.env.NAVO_XHS_HEADLESS?.trim().toLowerCase() !== "false";
}

export async function getPage(): Promise<Page> {
  const context = await getContext();
  const page = context.pages().find((candidate) => !candidate.isClosed()) ?? await context.newPage();
  page.setDefaultTimeout(18_000);
  page.setDefaultNavigationTimeout(18_000);
  return page;
}

export async function closeBrowser(): Promise<void> {
  const launched = contextPromise;
  contextPromise = undefined;
  if (!launched) return;
  const context = await launched.catch(() => undefined);
  await context?.close().catch(() => undefined);
}

export async function readSessionStatus(): Promise<SourceStatus> {
  try {
    const value = JSON.parse(await readFile(sessionFile, "utf8")) as { status?: unknown };
    return value.status === "authorized" || value.status === "expired"
      ? value.status
      : "not-connected";
  } catch {
    return "not-connected";
  }
}

export async function writeSession(status: "authorized" | "expired"): Promise<void> {
  await mkdir(dataDir, { recursive: true });
  await writeFile(sessionFile, JSON.stringify({
    status,
    checkedAt: new Date().toISOString(),
  }, null, 2));
}

export async function markExpired(): Promise<void> {
  if (await readSessionStatus() === "authorized") await writeSession("expired");
}

async function getContext(): Promise<BrowserContext> {
  if (!contextPromise) {
    const launched = launchProfile(isHeadless());
    contextPromise = launched;
    launched.then((context) => {
      context.on("close", () => {
        if (contextPromise === launched) contextPromise = undefined;
      });
    }, () => {
      if (contextPromise === launched) contextPromise = undefined;
    });
  }
  return contextPromise;
}
