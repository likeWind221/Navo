import { Access } from "../access.js";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { chromium, type BrowserContext, type Page, type Route } from "playwright";
import { SourceError, type SourceStatus } from "../contract.js";

const root = join(homedir(), ".navo", "sources", "xiaohongshu");
export const profileDir = process.env.NAVO_XHS_PROFILE?.trim() || join(root, "profile");

const proxyServer = process.env.NAVO_XHS_PROXY?.trim() || "direct://";
const pageIdleMs = 30_000;

const dataDir = dirname(profileDir);
export const sessionFile = join(dataDir, "session.json");
export const loginImage = join(dataDir, "login.png");

let contextPromise: Promise<BrowserContext> | undefined;
let collectionPage: Page | undefined;
let pageIdleTimer: NodeJS.Timeout | undefined;
let pageClosing: Promise<void> | undefined;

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

export async function getPage({ skipMedia = false } = {}): Promise<Page> {
  cancelPageIdleTimer();
  await pageClosing;
  if (await readSessionStatus() !== "authorized") throw new SourceError("source_login_required");
  const context = await getContext();
  const page = context.pages().find((candidate) => !candidate.isClosed()) ?? await context.newPage();
  collectionPage = page;
  await configurePage(page, skipMedia);
  page.setDefaultTimeout(18_000);
  page.setDefaultNavigationTimeout(18_000);
  return page;
}

export function schedulePageSleep(): void {
  cancelPageIdleTimer();
  const page = collectionPage;
  if (!page || page.isClosed() || pageClosing) return;

  pageIdleTimer = setTimeout(() => {
    pageIdleTimer = undefined;
    pageClosing = page.close()
      .catch((error: unknown) => {
        if (!page.isClosed()) {
          console.error("[xiaohongshu] idle page close failed", error instanceof Error ? error.name : typeof error);
        }
      })
      .finally(() => {
        if (page.isClosed() && collectionPage === page) collectionPage = undefined;
        pageClosing = undefined;
      });
  }, page.url().includes("/explore/") ? 180_000 : pageIdleMs).unref();
}

function cancelPageIdleTimer(): void {
  clearTimeout(pageIdleTimer);
  pageIdleTimer = undefined;
}

const filters = new WeakMap<Page, (route: Route) => Promise<void>>();

export async function configurePage(page: Page, skipMedia: boolean) {
  const previous = filters.get(page);
  if (previous) await page.unroute("**/*", previous);
  const access = Access.watch(page);
  const filter = (route: Route) => {
    const type = route.request().resourceType();
    if (type !== "image" && !(skipMedia && type === "media")) return route.fallback();
    if (access) access.counts.skipped++;
    return route.abort("blockedbyclient");
  };
  await page.route("**/*", filter);
  filters.set(page, filter);
}

export async function closeBrowser(): Promise<void> {
  cancelPageIdleTimer();
  await pageClosing;
  const launched = contextPromise;
  if (!launched) return;
  const context = await launched.catch(() => undefined);
  await context?.close();
  if (contextPromise === launched) contextPromise = undefined;
}

export async function clearSiteData(): Promise<void> {
  await closeBrowser();
  await rm(loginImage, { force: true });
  await rm(profileDir, { recursive: true, force: true });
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

export async function writeSession(status: SourceStatus, accountName?: string): Promise<void> {
  await mkdir(dataDir, { recursive: true });
  const existing = status === "not-connected" ? undefined : await readSessionAccount();
  const name = accountName ?? existing;
  await writeFile(sessionFile, JSON.stringify({
    status,
    ...(name ? { accountName: name } : {}),
    checkedAt: new Date().toISOString(),
  }, null, 2));
}

export async function readSessionAccount(): Promise<string | undefined> {
  try {
    const value = JSON.parse(await readFile(sessionFile, "utf8")) as { accountName?: unknown };
    return typeof value.accountName === "string" && value.accountName.trim()
      ? value.accountName.trim()
      : undefined;
  } catch {
    return undefined;
  }
}

export async function clearSession(): Promise<void> {
  await writeSession("not-connected");
}

export async function markExpired(): Promise<void> {
  if (await readSessionStatus() === "authorized") await writeSession("expired");
}

export async function getContext(headless = isHeadless()): Promise<BrowserContext> {
  if (!contextPromise) {
    const launched = launchProfile(headless);
    contextPromise = launched;
    launched.then((context) => {
      context.on("close", () => {
        if (contextPromise !== launched) return;
        contextPromise = undefined;
        collectionPage = undefined;
        cancelPageIdleTimer();
      });
    }, () => {
      if (contextPromise === launched) contextPromise = undefined;
    });
  }
  return contextPromise;
}
