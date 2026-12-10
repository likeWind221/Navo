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
  renderer: {
    root: resolve("."),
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
