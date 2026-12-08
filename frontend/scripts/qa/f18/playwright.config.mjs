import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const outputDir = fileURLToPath(new URL("../../../qa-output/f18/", import.meta.url));

export default defineConfig({
  testDir: ".",
  testMatch: "workspace.spec.mjs",
  outputDir,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 12_000 },
  reporter: [["list"], ["json", { outputFile: join(outputDir, "results.json") }]],
  use: { actionTimeout: 12_000, trace: "retain-on-failure" },
});
