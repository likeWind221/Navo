import { registerApiRoute } from "@mastra/core/server";
import { command, hostIdentity } from "./identity.js";
import { fromLocalPage } from "./origin.js";

// 同步本机身份，只接受本机页面或桌面主进程的请求。
export const identityRoute = registerApiRoute("/navo/v1/identity", {
  method: "POST",
  handler: async c => {
    if (!fromLocalPage(c.req.raw) || c.req.header("x-navo-identity") !== "1") {
      return c.json({ error: "invalid_origin" }, 403);
    }
    const input = command.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: "invalid_command" }, 400);
    try {
      return c.json(await hostIdentity.sync(input.data));
    } catch {
      return c.json({ error: "link_unavailable" }, 409);
    }
  },
});
