import { spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { join } from "node:path";
import { z } from "zod";

export const protectedKey = z.object({
  scheme: z.enum(["windows-dpapi", "aes-256-gcm"]),
  ciphertext: z.base64().min(1),
}).strict();

type ProtectedKey = z.infer<typeof protectedKey>;

export class ModelKeyStorageError extends Error {}

export function encryptKey(key: string): ProtectedKey {
  if (process.platform === "win32" && process.env.NAVO_MODEL_MASTER_KEY === undefined) {
    return { scheme: "windows-dpapi", ciphertext: dpapi("Protect", Buffer.from(key)).toString("base64") };
  }
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), nonce);
  const encrypted = Buffer.concat([cipher.update(key, "utf8"), cipher.final()]);
  return {
    scheme: "aes-256-gcm",
    ciphertext: Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString("base64"),
  };
}

export function decryptKey(key: ProtectedKey): string {
  const bytes = Buffer.from(key.ciphertext, "base64");
  if (key.scheme === "windows-dpapi") return dpapi("Unprotect", bytes).toString("utf8");
  const master = masterKey();
  try {
    const decipher = createDecipheriv("aes-256-gcm", master, bytes.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    throw new ModelKeyStorageError("无法解密已保存的 API Key，请检查 Host 加密密钥或重新输入 API Key。");
  }
}

function masterKey(): Buffer {
  const value = process.env.NAVO_MODEL_MASTER_KEY;
  if (!value || !/^[a-f\d]{64}$/iu.test(value)) {
    throw new ModelKeyStorageError("请为 Host 设置 64 个十六进制字符的 NAVO_MODEL_MASTER_KEY，再保存或读取模型密钥。");
  }
  return Buffer.from(value, "hex");
}

function dpapi(action: "Protect" | "Unprotect", data: Buffer): Buffer {
  if (process.platform !== "win32") {
    throw new ModelKeyStorageError("此 API Key 由 Windows 用户凭据保护，请在原账户读取或重新输入 API Key。");
  }
  const executable = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const script = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $data = [Convert]::FromBase64String([Console]::In.ReadToEnd())
    $result = [System.Security.Cryptography.ProtectedData]::${action}(
      $data, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser
    )
    [Console]::Write([Convert]::ToBase64String($result))
  `;
  const result = spawnSync(executable, [
    "-NoProfile", "-NoLogo", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64"),
  ], { input: data.toString("base64"), encoding: "utf8", windowsHide: true, timeout: 10_000 });
  if (result.status !== 0 || !result.stdout?.trim()) {
    throw new ModelKeyStorageError("无法使用当前 Windows 账户加密或解密 API Key。");
  }
  return Buffer.from(result.stdout.trim(), "base64");
}
