import { chromium } from "playwright";
import { expect, it } from "vitest";
import { Access } from "../sources/access.js";
import { configurePage } from "../sources/xiaohongshu/browser.js";

it("counts offline page traffic, preserves detail video and releases listeners", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const delivered: string[] = [];
    await page.route("**/*", route => {
      const type = route.request().resourceType();
      delivered.push(type);
      if (type === "fetch") return route.fulfill({ status: 429, headers: { "Retry-After": "120" } });
      if (type === "media") return route.fulfill({ status: 404 });
      return route.fulfill({ contentType: "text/html", body: '<img src="/photo"><video preload="auto" src="/clip.mp4"></video>' });
    });
    for (const skipMedia of [true, false]) {
      delivered.length = 0;
      const stats = new Access();
      const start = Date.now();
      await stats.run(async () => {
        await configurePage(page, skipMedia);
        await page.goto("https://offline.invalid/");
        await page.evaluate(async () => { await (globalThis as any).fetch("/api"); });
      });
      stats.stop();
      expect(delivered).not.toContain("image");
      expect(delivered.includes("media")).toBe(!skipMedia);
      expect(stats.counts).toMatchObject({ documents: 1, api: 1, skipped: skipMedia ? 2 : 1, limited: 1 });
      expect(stats.retryAt).toBeGreaterThanOrEqual(start + 120000);
      await page.evaluate(async () => { await (globalThis as any).fetch("/later"); });
      expect(stats.counts.api).toBe(1);
    }
  } finally {
    await browser.close();
  }
}, 15000);
