import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import { mockFeedApi } from "./scripts/dev/mock-api.js";

export default defineConfig({
  main: {
    build: {
      externalizeDeps: true,
      rollupOptions: {
        external: ["vite", "@vitejs/plugin-react"],
        input: { index: resolve("electron/main.ts") },
      },
    },
  },
  preload: {
    build: { rollupOptions: {
      input: { index: resolve("electron/preload.ts") },
      output: { format: "cjs", entryFileNames: "[name].cjs" },
    } },
  },
  renderer: {
    root: resolve("."),
    server: {
      proxy: {
        "/navo/v1/chat": process.env.NAVO_HOST_URL || "http://127.0.0.1:4111",
        "/navo/v1/settings/model": process.env.NAVO_HOST_URL || "http://127.0.0.1:4111",
      },
    },
    build: {
      rollupOptions: {
        input: resolve("index.html"),
      },
    },
    resolve: {
      alias: {
        "@": resolve("src"),
      },
    },
    plugins: [react(), mockFeedApi()],
  },
});
