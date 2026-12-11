import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";
import { createServer } from "vite";
import { test as base } from "vitest";

const output = new URL("../../qa-output/design/", import.meta.url);

export function artifactPath(name: string): string {
  mkdirSync(output, { recursive: true });
  return fileURLToPath(new URL(name, output));
}

export const test = browserTest();

export function browserTest(
  mode: "development" | "integration" = "development",
  options: { readonly allowRealSources?: boolean } = {},
) {
  return base.extend<{ web: { page: Page; url: string } }>({
    async web({ task }, runTest) {
      const externalUrl = mode === "development" ? process.env.NAVO_QA_URL : undefined;
      const server = externalUrl
        ? undefined
        : await createServer({
          mode,
          server: { host: "127.0.0.1", port: 0 },
          optimizeDeps: { include: ["eventsource-parser", "eventsource-parser/stream"] },
        });
      try {
        await server?.listen();
        const url = externalUrl ?? server?.resolvedUrls?.local[0];
        if (!url) throw new Error(`No local URL available for "${task.name}"`);

        const channel = process.env.NAVO_QA_BROWSER_CHANNEL;
        const browser = await chromium.launch(channel ? { channel } : {});
        try {
          const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
          if (mode === "integration" && !options.allowRealSources) {
            await page.route(/\/navo\/v1\/(?:feed|search|detail|login|logout)(?:\?|$)/u, route => route.abort());
            await page.route("**/navo/v1/sources", route => route.fulfill({ json: { sources: [{
              id: "xiaohongshu",
              name: "小红书",
              status: "authorized",
              capabilities: ["feed", "search", "detail", "login"],
            }] } }));
          }
          await runTest({ page, url });
        } finally {
          await browser.close();
        }
      } finally {
        await server?.close();
      }
    },
  });
}
