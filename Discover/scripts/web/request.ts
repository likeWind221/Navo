import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import { workspaceIdentityHeader, workspaceIdentityPath, workspaceShutdownHeader, workspaceShutdownPath } from "../../shared/workspace.js";

const apiRoute = /^\/api\/v1(?:[/?]|$)/;

export function localWebRequest(request: IncomingMessage, response: ServerResponse, options: {
  readonly port: number | undefined;
  readonly token: string;
  readonly api: RequestListener;
  readonly page: RequestListener | undefined;
  readonly shutdown: () => void;
  readonly shutdownKey: string | null | undefined;
  readonly instanceId: string | undefined;
}): void {
  if (request.url !== "/health" && !apiRoute.test(request.url ?? "")) {
    if (options.page === undefined) response.writeHead(503).end();
    else options.page(request, response);
    return;
  }
  if (!acceptsLocalApiRequest(request, options.port)) {
    response.writeHead(403, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    response.end(JSON.stringify({ message: "本机 Host 只接受来自 Navo Web 页面的请求。" }));
    return;
  }
  if (request.method === "GET" && request.url === workspaceIdentityPath) {
    if (options.instanceId === undefined) response.writeHead(404).end();
    else response.writeHead(204, { "Cache-Control": "no-store", [workspaceIdentityHeader]: options.instanceId }).end();
    return;
  }
  if (request.method === "POST" && request.url === workspaceShutdownPath) {
    if (options.shutdownKey === undefined
      || (options.shutdownKey !== null && request.headers[workspaceShutdownHeader.toLowerCase()] !== options.shutdownKey)) {
      response.writeHead(403, { "Cache-Control": "no-store" }).end();
      return;
    }
    response.writeHead(204, { "Cache-Control": "no-store" });
    response.end(options.shutdown);
    return;
  }
  request.headers.authorization = `Bearer ${options.token}`;
  options.api(request, response);
}

export function acceptsLocalApiRequest({ method, headers }: Pick<IncomingMessage, "method" | "headers">, port: number | undefined): boolean {
  if (port === undefined || headers.host !== `127.0.0.1:${port}`) return false;
  const site = headers["sec-fetch-site"];
  if (site !== undefined && site !== "same-origin" && site !== "none") return false;
  const origin = `http://${headers.host}`;
  if (method === "GET" || method === "HEAD") return headers.origin === undefined || headers.origin === origin;
  return (method === "POST" || method === "PATCH" || method === "DELETE") && headers.origin === origin;
}
