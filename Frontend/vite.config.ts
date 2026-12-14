import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mockFeedApi } from "./scripts/dev/mock-api.js";

export default defineConfig(({ mode }) => ({
  plugins: mode === "integration" ? [react()] : [react(), mockFeedApi()],
  server: {
    port: 5173,
    watch: { ignored: ["**/out/**", "**/qa-output/**"] },
    proxy: {
      [mode === "integration" ? "/navo/v1" : "/navo/v1/chat"]: process.env.NAVO_HOST_URL || "http://127.0.0.1:4111",
      ...(mode === "integration" ? {} : {
        "/navo/v1/identity": process.env.NAVO_HOST_URL || "http://127.0.0.1:4111",
        "/navo/v1/settings/model": process.env.NAVO_HOST_URL || "http://127.0.0.1:4111",
      }),
    },
  },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
}));
