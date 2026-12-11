import type { Page } from "playwright";
import { SourceError } from "../contract.js";
import { markExpired, readSessionAccount, writeSession } from "./browser.js";
import { readAccountName } from "./login.js";
import { classifyBlockedPath, type BlockedPage } from "./map.js";

export async function checkBlocked(page: Page): Promise<void> {
  const blocked = classifyPageUrl(page.url());
  if (blocked === "verification") {
    throw new SourceError("source_verification_required");
  }
  if (blocked === "login") {
    await markExpired();
    throw new SourceError("source_login_required");
  }
  if (await page.locator(".login-container").isVisible().catch(() => false)) {
    await markExpired();
    throw new SourceError("source_login_required");
  }
}

export async function confirmAuthorized(page?: Page): Promise<void> {
  const accountName = await readSessionAccount() ?? (page ? await readAccountName(page) : undefined);
  await writeSession("authorized", accountName);
}

function classifyPageUrl(url: string): BlockedPage | undefined {
  try {
    return classifyBlockedPath(new URL(url).pathname);
  } catch {
    return undefined;
  }
}
