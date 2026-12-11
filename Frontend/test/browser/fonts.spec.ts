import { writeFileSync } from "node:fs";
import { expect } from "vitest";
import { artifactPath, test } from "./fixture.js";

type FontMeasurements = {
  shifts: number[];
  paints: Record<string, number>;
  fontTimings: { weight: string; status: string; at: number }[];
};

type LayoutShiftEntry = PerformanceEntry & { hadRecentInput: boolean; value: number };

declare global {
  interface Window {
    __fontQa?: FontMeasurements;
  }
}

const rareTitle = "驫龘 笔记与书签：用 3 个文件夹搭起不会失控的知识库 · Q4 复盘";
const rareAuthor = "酆彧";

test("Discover loads fonts and measures layout shifts and rare glyphs", async ({ web: { page, url } }) => {
  const label = process.env.NAVO_QA_FONT_LABEL ?? "run";
  if (!/^[a-z0-9_-]+$/iu.test(label)) throw new Error("Invalid NAVO_QA_FONT_LABEL");
  const slow = process.env.NAVO_QA_SLOW === "1";
  if (slow) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: (2 * 1024 * 1024) / 8,
      uploadThroughput: (1024 * 1024) / 8,
    });
  }

  await page.addInitScript(() => {
    const state: FontMeasurements = { shifts: [], paints: {}, fontTimings: [] };
    window.__fontQa = state;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as LayoutShiftEntry[]) {
        if (!entry.hadRecentInput) state.shifts.push(entry.value);
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) state.paints[entry.name] = Math.round(entry.startTime);
    }).observe({ type: "paint", buffered: true });
    document.fonts?.addEventListener("loadingdone", event => {
      for (const face of event.fontfaces) {
        state.fontTimings.push({
          weight: face.weight,
          status: face.status,
          at: Math.round(performance.now()),
        });
      }
    });
  });

  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => document.fonts.status === "loaded", null, { timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(800);

  const firstScreen = await page.evaluate(() => {
    const entries = performance.getEntriesByType("resource").filter(
      (entry): entry is PerformanceResourceTiming =>
        entry instanceof PerformanceResourceTiming && /\.woff2(\?|$)/u.test(entry.name),
    );
    const fonts = entries.map(entry => ({
      file: entry.name.split("/").pop(),
      bytes: entry.encodedBodySize,
      duration: Math.round(entry.duration),
    }));
    const shifts = window.__fontQa?.shifts ?? [];
    return {
      fonts,
      fontBytes: fonts.reduce((sum, item) => sum + item.bytes, 0),
      fontFileCount: fonts.length,
      cls: Number(shifts.reduce((sum, value) => sum + value, 0).toFixed(5)),
      shiftCount: shifts.length,
      paints: window.__fontQa?.paints ?? {},
      fontTimings: window.__fontQa?.fontTimings ?? [],
      fontsStatus: document.fonts.status,
    };
  });

  const rareCheck = await page.evaluate(({ title, author }) => {
    const host = document.createElement("article");
    host.setAttribute("data-qa", "rare-title");
    host.style.cssText =
      "position:fixed;left:24px;bottom:24px;z-index:99999;background:var(--bg-surface);" +
      "border:1px solid var(--line);border-radius:var(--radius-md);padding:12px 16px;" +
      "box-shadow:var(--shadow-2);max-width:560px";
    const heading = document.createElement("h3");
    heading.style.cssText = "font:500 var(--text-lg)/1.35 var(--font-sans);color:var(--fg);margin:0";
    heading.textContent = title;
    const meta = document.createElement("p");
    meta.style.cssText = "font:400 var(--text-sm)/1.6 var(--font-sans);color:var(--fg-subtle);margin:4px 0 0";
    meta.textContent = `${author} · 2026-02-12 · 知识管理`;
    host.append(heading, meta);
    document.body.append(host);

    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Cannot inspect glyphs without a 2D canvas");
    const ink = (ch: string, family: string) => {
      ctx.clearRect(0, 0, 48, 48);
      ctx.font = `32px ${family}`;
      ctx.fillStyle = "#000";
      ctx.fillText(ch, 4, 38);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      let sum = 0;
      let hash = 0;
      for (let i = 3; i < data.length; i += 4) {
        const alpha = data[i] ?? 0;
        sum += alpha;
        hash = (hash * 31 + alpha) | 0;
      }
      return { ink: sum, hash };
    };
    const notdef = ink("\uFFFF", '"OPPO Sans", "notdef-reference"');
    const report = [];
    for (const ch of [...title, ...author]) {
      if (/[\s0-9A-Za-z·:：,，、。]/u.test(ch)) continue;
      const own = ink(ch, '"OPPO Sans"');
      const fallbackOnly = ink(ch, '"__not-a-font__"');
      report.push({
        ch,
        fromOppoSans: own.hash !== fallbackOnly.hash,
        tofu: own.hash === notdef.hash,
      });
    }
    return {
      report,
      height: Math.round(host.getBoundingClientRect().height),
      headingFont: getComputedStyle(heading).fontFamily,
    };
  }, { title: rareTitle, author: rareAuthor });

  await page.screenshot({ path: artifactPath(`fonts-${label}.png`) });

  const summary = {
    label,
    url,
    throttled: slow,
    ...firstScreen,
    rareTitle: rareTitle,
    rareAuthor: rareAuthor,
    rareHeight: rareCheck.height,
    rareHeadingFont: rareCheck.headingFont,
    rareChars: rareCheck.report,
    rareTofu: rareCheck.report.filter(item => item.tofu).map(item => item.ch),
    rareFallback: rareCheck.report.filter(item => !item.fromOppoSans).map(item => item.ch),
    pageErrors: errors,
  };
  writeFileSync(artifactPath(`fonts-${label}.json`), `${JSON.stringify(summary, null, 2)}\n`);

  console.log(`[${label}] fonts ${(summary.fontBytes / 1024).toFixed(1)} KiB in ${summary.fontFileCount} files${slow ? " (2Mbps)" : ""}`);
  console.log(`[${label}] cls ${summary.cls} over ${summary.shiftCount} shifts`);
  console.log(`[${label}] first-paint ${summary.paints["first-paint"] ?? "?"}ms · fcp ${summary.paints["first-contentful-paint"] ?? "?"}ms · fonts ${summary.fontTimings.at(-1)?.at ?? "?"}ms`);
  for (const item of summary.fonts) console.log(`  ${item.file} ${(item.bytes / 1024).toFixed(1)} KiB ${item.duration}ms`);
  console.log(`[${label}] rare tofu: ${summary.rareTofu.length === 0 ? "none" : summary.rareTofu.join("")}`);
  console.log(`[${label}] rare fallback: ${summary.rareFallback.join("") || "none"}`);
  if (errors.length > 0) console.log(`[${label}] page errors: ${errors.join(" | ")}`);

  expect(summary.fontBytes).toBeGreaterThan(0);
  expect(summary.fontsStatus).toBe("loaded");
  expect(summary.pageErrors).toEqual([]);
});
