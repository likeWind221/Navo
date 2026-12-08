import { basename, dirname, join, resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

export interface ResolveHostLaunchOptions {
  readonly appPath: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly execPath?: string;
  readonly runtime?: "node" | "electron";
  readonly home?: string;
}

export function resolveHostLaunchConfig(options: ResolveHostLaunchOptions) {
  const env = options.env ?? process.env;
  if (env.NAVO_HOST_MODE !== undefined && env.NAVO_HOST_MODE !== "real" && env.NAVO_HOST_MODE !== "mock") {
    throw new Error("NAVO_HOST_MODE must be either real or mock.");
  }
  const runtime = options.runtime ?? (process.versions.electron === undefined ? "node" : "electron");
  const repoRoot = resolve(env.NAVO_REPO_ROOT ?? defaultRepoRoot(options.appPath));
  const childEnv = { ...env };
  delete childEnv.ELECTRON_RUN_AS_NODE;
  if (env.NAVO_HOST_MODE !== "mock" && env.LLM_API_KEY === undefined && env.DEEPSEEK_API_KEY === undefined && (env.LLM_PROVIDER === undefined || env.LLM_PROVIDER === "deepseek")) {
    const path = resolve(options.home ?? homedir(), ".config/navo/provider.json");
    if (existsSync(path)) {
      let config: unknown;
      try { config = JSON.parse(readFileSync(path, "utf8")); }
      catch { throw new Error("Unable to read Navo provider configuration"); }
      if (typeof config !== "object" || config === null || !("apiKey" in config) || typeof config.apiKey !== "string" || !config.apiKey.trim() || /[\r\n]/.test(config.apiKey)) {
        throw new Error("Navo provider configuration contains an invalid API key");
      }
      childEnv.DEEPSEEK_API_KEY = config.apiKey;
    }
  }
  return {
    command: env.NAVO_NODE_BIN?.trim()
      || (runtime === "electron" ? "node" : options.execPath ?? process.execPath),
    cwd: repoRoot,
    env: childEnv,
    secrets: [childEnv.LLM_API_KEY ?? "", childEnv.DEEPSEEK_API_KEY ?? "", childEnv.EXA_API_KEY ?? ""],
  };
}

export function workspaceDiscoveryPath(env: NodeJS.ProcessEnv): string {
  const home = resolve(env.NAVO_HOME?.trim() ?? join(homedir(), ".navo"));
  return join(home, "workspace.json");
}

function defaultRepoRoot(appPath: string): string {
  const resolvedAppPath = resolve(appPath);
  if (basename(resolvedAppPath).toLowerCase() === "main"
    && basename(dirname(resolvedAppPath)).toLowerCase() === "out") {
    return resolve(resolvedAppPath, "..", "..", "..");
  }
  return resolve(resolvedAppPath, "..");
}
