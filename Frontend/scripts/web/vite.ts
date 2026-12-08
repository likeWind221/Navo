import { resolve } from "node:path";
import { createServer } from "vite";
import type { LocalPageFactory } from "../../../Discover/shared/workspace.js";

export const createLocalPage: LocalPageFactory = async (root, server) => {
  const vite = await createServer({
    root,
    configFile: resolve(root, "vite.config.ts"),
    server: {
      middlewareMode: { server },
      hmr: { server },
      cors: false,
      fs: { allow: [root, resolve(import.meta.dirname, "../../../Discover/shared")] },
    },
  });
  return { handle: vite.middlewares, close: () => vite.close() };
};
