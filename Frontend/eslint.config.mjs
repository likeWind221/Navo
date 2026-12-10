// ESLint flat config：只做「语法 + React hooks」的最小集合，形态与项目现有栈一致。
//   - @eslint/js recommended：JS 层面的常见错误
//   - typescript-eslint recommended（不带类型信息）：TS 语法与常见陷阱；
//     不开 projectService，lint 不依赖 tsc program（类型检查由 `pnpm typecheck` 负责）
//   - eslint-plugin-react-hooks：hooks 调用顺序与依赖数组
// 说明：仓库里的 typescript 是 6.0 API（npm:@typescript/typescript6），
// tsc 可执行文件来自 @typescript/native（7.x）。typescript-eslint 目前只支持 6.0 API，
// 这样拆开后 `pnpm typecheck`（TS 7）与 `pnpm lint`（TS 6 API）互不影响。

import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["out/**", "dist/**", "node_modules/**", "qa-output/**", "src/assets/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" },
      ],
    },
  },
  {
    files: ["**/*.{mjs,js}"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
