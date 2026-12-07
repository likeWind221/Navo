import { timingSafeEqual } from "node:crypto";
import type { Context } from "cordis";
import { createHttpHost } from "./server.js";

export async function startConfiguredHttpHost(ctx: Context, env: NodeJS.ProcessEnv = process.env) {
  const configuredPort = env.NAVO_HTTP_PORT;
  if (configuredPort === undefined) return undefined;
  const token = env.NAVO_HTTP_TOKEN;
  const port = Number(configuredPort);
  if (!/^\d+$/.test(configuredPort) || !Number.isInteger(port) || port < 0 || port > 65_535) {
    throw new Error("NAVO_HTTP_PORT must be a valid port number.");
  }
  if (token === undefined || !/^[-_A-Za-z0-9]{32,256}$/.test(token)) {
    throw new Error("NAVO_HTTP_TOKEN must contain 32–256 URL-safe characters.");
  }
  const secret = Buffer.from(token);
  const origin = env.NAVO_HTTP_ORIGIN;
  const host = createHttpHost(ctx, {
    authenticate(candidate) {
      const bytes = Buffer.from(candidate);
      return bytes.length === secret.length && timingSafeEqual(bytes, secret) ? "owner" : undefined;
    },
    mayAccessProject: principal => principal === "owner",
    ...(origin === undefined ? {} : { origin }),
  });
  try {
    const address = await host.listen({ host: "127.0.0.1", port });
    process.stderr.write(`[navo-http] ${address}\n`);
    return host;
  } catch (error) {
    await host.close();
    throw error;
  }
}
