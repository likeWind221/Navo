import { _electron, chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createServer as httpServer } from "node:http";
import { once } from "node:events";

const dir = mkdtempSync(join(tmpdir(), "navo-identity-"));
let id = "a";
const mock = httpServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "null");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "rid,content-type,x-navo-identity");
  res.setHeader("Content-Type", "application/json");
  const send = value => res.end(JSON.stringify(value));
  if (req.method === "OPTIONS") return res.end();
  let raw = "";
  for await (const part of req) raw += part;
  const body = JSON.parse(raw || "{}");
  if (url.pathname.endsWith("/me")) return send({userId:id, nickname:id, email:id+"@example.test"});
  if (url.pathname.endsWith("/link")) return send({code:id.repeat(64)});
  if (url.pathname.endsWith("/identity")) return send(body.action === "prepare"
    ? {challenge:"c".repeat(64)} : {status:"authenticated", chatKey:id.repeat(64)});
  if (url.pathname.endsWith("/catalog")) return send({
    current: {provider:"deepseek",model:"deepseek-v4-pro",baseUrl:"https://api.deepseek.com",hasApiKey:true},
    providers:[{id:"deepseek",name:"DeepSeek",models:[{id:"deepseek-v4-pro",name:"Demo",description:"demo",
      defaultThinking:"high",thinking:[{value:"high",label:"High"}]}]}],
  });
  if (url.pathname.endsWith("/threads")) {
    if (req.headers["x-navo-chat"] !== id.repeat(64)) return send({threads:[],hasMore:false});
    return send({threads:[{id,title:"History-"+id}],hasMore:false});
  }
  if (url.pathname.endsWith("/messages")) return send({messages:[{
    id:"one",role:"assistant",content:"Private-"+id+" [fixture-1]",
  }],hasMore:false});
  res.writeHead(404).end();
});
mock.listen(0,"127.0.0.1");
await once(mock,"listening");
const api = "http://127.0.0.1:"+mock.address().port;
process.env.NAVO_HOST_URL = process.env.VITE_CLOUD_URL = api;
const vite = await createServer({server:{host:"127.0.0.1",port:0}});
await vite.listen();
const url = vite.resolvedUrls.local[0];
try {
  for (const desktop of [false,true]) {
    id = "a";
    const app = desktop ? await _electron.launch({
      args:["--user-data-dir="+dir,"."],env:{...process.env,ELECTRON_RENDERER_URL:url,NAVO_CLOUD_URL:api},
    }) : await chromium.launch();
    try {
      const page = desktop ? await app.firstWindow() : await app.newPage();
      await page.setViewportSize({width:1920,height:1080});
      if (!desktop) await page.goto(url);
      await page.getByRole("button",{name:"跳过"}).click({timeout:15000});
      await page.getByRole("button",{name:"History-a"}).click({timeout:10000});
      await expect(page.getByText(/Private-a/)).toBeVisible();
      id = "b";
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await expect(page.getByRole("button",{name:"History-b"})).toBeVisible();
      await expect(page.getByText(/Private-a|History-a/)).toHaveCount(0);
      console.log(desktop ? "Electron OK" : "Web OK");
    } finally { await app.close(); }
  }
} finally {
  await vite.close();
  mock.close();
  rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
