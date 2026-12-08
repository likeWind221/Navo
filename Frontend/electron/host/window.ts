import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { resolveHostLaunchConfig, workspaceHostArgs } from "../../../Discover/shared/launch.js";
import { workspaceShutdownHeader, workspaceShutdownPath, workspaceUrl } from "../../../Discover/shared/workspace.js";
import { redactHostLog } from "./logging.js";

export function launchWorkspace(appPath: string, built: boolean) {
  const config = resolveHostLaunchConfig({ appPath });
  const shutdownKey = randomBytes(32).toString("base64url");
  const args = workspaceHostArgs(config.cwd, resolve(config.cwd, "Frontend"),
    ["--no-open", "--reuse", "--port", "0", ...(built ? ["--built"] : [])]);
  const child = spawn(config.command, args, {
    cwd: config.cwd, env: { ...config.env, NAVO_WEB_SHUTDOWN_KEY: shutdownKey }, stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
  });
  const exit = new Promise<void>(resolveExit => child.once("close", () => resolveExit()));
  const ready = Promise.withResolvers<string>();
  let ownerAddress: string | undefined;
  let announced = false;
  const timeout = setTimeout(() => ready.reject(new Error("Navo Host did not start in time.")), 30_000);
  const output = createInterface({ input: child.stdout });
  const errors = createInterface({ input: child.stderr });
  output.on("line", line => {
    const match = /^Navo Web( existing)?  (\S+)$/u.exec(line);
    const address = match === null ? undefined : workspaceUrl(match[2]!);
    if (address !== undefined && !announced) {
      announced = true;
      if (match?.[1] === undefined) ownerAddress = address;
      ready.resolve(address);
    }
  });
  errors.on("line", line => process.stderr.write(`${redactHostLog(line, config.secrets)}\n`));
  child.once("error", ready.reject);
  void exit.then(() => ready.reject(new Error("Navo Host exited before providing its application URL.")));
  const address = ready.promise.finally(() => clearTimeout(timeout));
  let closing: Promise<void> | undefined;
  return {
    address,
    close: () => closing ??= (async () => {
      if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
        await exit;
        return;
      }
      const deadline = setTimeout(() => child.kill(), 5_000);
      try {
        if (ownerAddress === undefined) {
          if (!announced) child.kill();
        }
        else {
          const endpoint = new URL(workspaceShutdownPath, ownerAddress);
          try {
            const response = await fetch(endpoint, {
              method: "POST", headers: { Origin: endpoint.origin, [workspaceShutdownHeader]: shutdownKey },
              signal: AbortSignal.timeout(2_000),
            });
            if (!response.ok) child.kill();
          } catch {
            child.kill();
          }
        }
        await exit;
      } finally {
        clearTimeout(deadline);
      }
    })(),
  };
}
