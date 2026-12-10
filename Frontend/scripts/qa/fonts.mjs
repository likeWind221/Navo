// 字体体积与渲染 QA：统计首屏真实下载的字体字节、字体切换造成的布局位移（CLS），
// 并用一条含生僻字的笔记标题验证「无豆腐块、无 fallback 突跳」。
//
// 用法：node scripts/qa/fonts.mjs <local Web URL> [label]
// 例：  node scripts/qa/fonts.mjs http://localhost:5173 before
//       NAVO_QA_SLOW=1 node scripts/qa/fonts.mjs http://localhost:5173 before-slow
//
// NAVO_QA_SLOW=1 时用 CDP 把网络压到 2Mbps / 150ms RTT，用来观察 `font-display: swap`
// 在慢网下的表现（字体到位前后的布局位移）。结果写入
// qa-output/design/fonts-<label>.json，截图写入 fonts-<label>.png。

import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const target = process.argv[2];
const label = process.argv[3] ?? "run";
if (!target) throw new Error("Usage: node scripts/qa/fonts.mjs <local Web URL> [label]");

const slow = process.env.NAVO_QA_SLOW === "1";
const outDir = fileURLToPath(new URL("../../qa-output/design/", import.meta.url));
mkdirSync(outDir, { recursive: true });
const outFile = name => fileURLToPath(new URL(name, new URL("../../qa-output/design/", import.meta.url)));

// 生僻字标题：驫龘 两个字不在 OPPO Sans 3.0 中文版的字符表里（靠系统字体回退），
// 后面的字都在表内，用来同时验证「有字」与「没字时回退」两种情况。
const RARE_TITLE = "驫龘 笔记与书签：用 3 个文件夹搭起不会失控的知识库 · Q4 复盘";
const RARE_AUTHOR = "酆彧";

const browser = await chromium.launch({ channel: process.env.NAVO_QA_BROWSER_CHANNEL });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

if (slow) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (2 * 1024 * 1024) / 8,
    uploadThroughput: (1024 * 1024) / 8,
  });
}

await page.addInitScript(() => {
  // 在页面脚本之前装好观察器，才能抓到首屏的位移与绘制时间点
  const state = { shifts: [], paints: {}, fontTimings: [] };
  window.__fontQa = state;
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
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

const errors = [];
page.on("pageerror", error => errors.push(error.message));

await page.goto(target, { waitUntil: "load" });
await page.waitForFunction(() => document.fonts.status === "loaded", null, { timeout: 30_000 }).catch(() => undefined);
await page.waitForTimeout(800);

const firstScreen = await page.evaluate(() => {
  const entries = performance.getEntriesByType("resource").filter(entry => /\.woff2(\?|$)/u.test(entry.name));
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

// 视觉验证：把生僻字标题插进页面，用页面的字体栈渲染，再逐字判断字形来源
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
  function ink(ch, family) {
    ctx.clearRect(0, 0, 48, 48);
    ctx.font = `32px ${family}`;
    ctx.fillStyle = "#000";
    ctx.fillText(ch, 4, 38);
    const data = ctx.getImageData(0, 0, 48, 48).data;
    let sum = 0;
    let hash = 0;
    for (let i = 3; i < data.length; i += 4) {
      sum += data[i];
      hash = (hash * 31 + data[i]) | 0;
    }
    return { ink: sum, hash };
  }
  // notdef / 缺字时浏览器画出来的「豆腐块」参考位图
  const notdef = ink("\uFFFF", '"OPPO Sans", "notdef-reference"');
  const report = [];
  for (const ch of [...title, ...author]) {
    if (/[\s0-9A-Za-z·:：,，、。]/u.test(ch)) continue;
    const own = ink(ch, '"OPPO Sans"');
    // 拿掉 OPPO Sans 只留系统字体：两次结果一致说明该字不是 OPPO Sans 画的（即走了回退）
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
}, { title: RARE_TITLE, author: RARE_AUTHOR });

await page.screenshot({ path: outFile(`fonts-${label}.png`) });

const summary = {
  label,
  url: target,
  throttled: slow,
  ...firstScreen,
  rareTitle: RARE_TITLE,
  rareAuthor: RARE_AUTHOR,
  rareHeight: rareCheck.height,
  rareHeadingFont: rareCheck.headingFont,
  rareChars: rareCheck.report,
  rareTofu: rareCheck.report.filter(item => item.tofu).map(item => item.ch),
  rareFallback: rareCheck.report.filter(item => !item.fromOppoSans).map(item => item.ch),
  pageErrors: errors,
};
writeFileSync(outFile(`fonts-${label}.json`), `${JSON.stringify(summary, null, 2)}\n`);

console.log(`[${label}] fonts ${(summary.fontBytes / 1024).toFixed(1)} KiB in ${summary.fontFileCount} files${slow ? " (2Mbps)" : ""}`);
console.log(`[${label}] cls ${summary.cls} over ${summary.shiftCount} shifts`);
console.log(`[${label}] first-paint ${summary.paints["first-paint"] ?? "?"}ms · fcp ${summary.paints["first-contentful-paint"] ?? "?"}ms · fonts ${summary.fontTimings.at(-1)?.at ?? "?"}ms`);
for (const item of summary.fonts) console.log(`  ${item.file} ${(item.bytes / 1024).toFixed(1)} KiB ${item.duration}ms`);
console.log(`[${label}] rare tofu: ${summary.rareTofu.length === 0 ? "none" : summary.rareTofu.join("")}`);
console.log(`[${label}] rare fallback: ${summary.rareFallback.join("") || "none"}`);
if (errors.length > 0) console.log(`[${label}] page errors: ${errors.join(" | ")}`);

await browser.close();
