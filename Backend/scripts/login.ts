import { loadEnvFile } from "node:process";

try {
  loadEnvFile();
} catch {
  // No local .env file; use the current process environment.
}

const { loginXiaohongshu } = await import("../sources/xiaohongshu/login.js");

try {
  await loginXiaohongshu();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
