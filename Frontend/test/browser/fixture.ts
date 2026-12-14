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
  options: { readonly allowRealSources?: boolean; readonly firstVisit?: boolean } = {},
) {
  return base.extend<{ web: { page: Page; url: string } }>({
    async web({ task }, runTest) {
      const externalUrl = mode === "development" ? process.env.NAVO_QA_URL : process.env.NAVO_QA_INTEGRATION_URL;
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
          const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
          await page.route("**/navo/v1/identity", route => route.fulfill({ json: { status: "guest" } }));
          await page.route("**/navo/v1/me", route => route.fulfill({ status: 401, json: {} }));
          await page.route("**/auth/**", route => route.fulfill({ status: 401, json: {} }));
          await page.route("**/navo/v1/account/**", route => route.abort());
          if (!options.firstVisit) await page.addInitScript(() => localStorage.setItem("navo:guide:v1", "seen"));
          await page.route("**/navo/v1/settings/model/choice", route => route.fulfill({ json: route.request().postDataJSON() }));
          await page.route("**/navo/v1/settings/model/catalog", route => route.fulfill({ json: {
            current: { provider: "deepseek", model: "deepseek-v4-pro", baseUrl: "https://api.deepseek.com", hasApiKey: true },
            providers: [{ id: "deepseek", name: "DeepSeek", models: [
              { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro", description: "复杂检索与长文推理",
                defaultThinking: "high", thinking: [{ value: "low", label: "低" }, { value: "high", label: "高" }] },
              { id: "deepseek-flash", name: "DeepSeek Flash", description: "日常对话，响应更快",
                defaultThinking: "high", thinking: [
                  { value: "low", label: "低" }, { value: "high", label: "高" }, { value: "max", label: "最高" },
                ] },
            ] }],
          } }));
          if (mode === "integration" && !options.allowRealSources) {
            await page.route(/\/navo\/v1\/(?:feed|search|detail|comments|login|logout)(?:\?|$)/u, route => route.abort());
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
