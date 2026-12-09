import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mockFeedApi } from "./scripts/dev/mock-api.js";

// Browser preview must use the same automatic JSX runtime as Electron's renderer.
// `dev:web` 只跑前端，/api/v1 由 scripts/dev/mock-api.ts 的示例数据接管。
export default defineConfig({
  plugins: [react(), mockFeedApi()],
  // 构建产物和 QA 截图不参与 HMR，避免 dev 与 build 并行时反复刷新
  server: { port: 5173, watch: { ignored: ["**/out/**", "**/qa-output/**"] } },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
