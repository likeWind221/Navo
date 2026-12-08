import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  main: {
    build: {
      externalizeDeps: true,
      rollupOptions: {
        external: ["vite", "@vitejs/plugin-react"],
        input: {
          index: resolve("electron/main.ts"),
          roadmap: resolve("scripts/qa/roadmap.ts"),
        },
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
    plugins: [react()],
  },
});
