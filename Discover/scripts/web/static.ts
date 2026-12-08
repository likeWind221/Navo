import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { RequestListener } from "node:http";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};

export function serveStatic(root: string): RequestListener {
  return (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405).end();
      return;
    }
    let name: string;
    try {
      const path = decodeURIComponent(new URL(request.url ?? "/", "http://127.0.0.1").pathname);
      name = resolve(root, `.${path === "/" ? "/index.html" : path}`);
    } catch {
      response.writeHead(400).end();
      return;
    }
    const suffix = relative(root, name);
    if (suffix === ".." || suffix.startsWith(`..${sep}`) || isAbsolute(suffix)) {
      response.writeHead(404).end();
      return;
    }
    void stat(name).then(info => {
      if (!info.isFile()) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, {
        "Content-Type": types[extname(name)] ?? "application/octet-stream",
        "Content-Length": info.size,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": extname(name) === ".html" ? "no-store" : "private, max-age=3600",
      });
      if (request.method === "HEAD") response.end();
      else {
        const input = createReadStream(name);
        response.once("close", () => input.destroy());
        input.once("error", error => response.destroy(error));
        input.pipe(response);
      }
    }, () => response.writeHead(404).end());
  };
}
