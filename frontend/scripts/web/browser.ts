import { spawn } from "node:child_process";

const browserEnvironment = [
  "PATH", "SystemRoot", "WINDIR", "USERPROFILE", "HOME", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP",
  "DISPLAY", "WAYLAND_DISPLAY", "XDG_RUNTIME_DIR", "XDG_CONFIG_HOME", "DBUS_SESSION_BUS_ADDRESS", "LANG",
] as const;

export function openLocalBrowser(url: string): void {
  if (process.env.SSH_CONNECTION || process.env.SSH_CLIENT || process.env.SSH_TTY || process.env.CI) return;
  const [command, ...args] = process.platform === "win32" ? ["rundll32.exe", "url.dll,FileProtocolHandler", url]
    : process.platform === "darwin" ? ["open", url] : ["xdg-open", url];
  if (command === undefined) return;
  const env = Object.fromEntries(browserEnvironment.map(name => [name, process.env[name]]));
  const warn = (): void => console.warn("未能自动打开浏览器，请打开上方显示的 Navo Web 地址。");
  const child = spawn(command, args, { env, stdio: "ignore", detached: true, windowsHide: true });
  child.once("error", warn);
  child.once("exit", code => { if (code !== 0) warn(); });
  child.unref();
}
