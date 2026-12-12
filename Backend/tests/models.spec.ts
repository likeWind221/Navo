import { deepseek } from "../models/provider/deepseek.js";
import { registerProviders, describeProvider } from "../models/provider/index.js";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fromLocalPage } from "../mastra/origin.js";
import { modelFailure, modelInput, modelSettings, ModelNotConfigured } from "../models/index.js";
import { decryptKey, encryptKey, ModelKeyStorageError } from "../models/secrets.js";

const directories: string[] = [];
const flash = { provider: "deepseek", model: "deepseek-flash" } as const;
const pro = { provider: "deepseek", model: "deepseek-v4-pro" } as const;

beforeEach(() => {
  vi.stubEnv("NAVO_MODEL_MASTER_KEY", "ad".repeat(32));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("model settings", () => {
  it("accepts the same-origin loopback proxy and rejects external or cross-origin pages", () => {
    const request = (origin: string, site: string) => new Request("http://127.0.0.1:4111", {
      headers: { Origin: origin, "Sec-Fetch-Site": site },
    });
    expect(fromLocalPage(request("http://localhost:5173", "same-origin"))).toBe(true);
    expect(fromLocalPage(request("http://127.0.0.1:5173", "same-site"))).toBe(false);
    expect(fromLocalPage(request("https://example.com", "same-origin"))).toBe(false);
    expect(fromLocalPage(request("http://localhost:5173", "cross-site"))).toBe(false);
  });

  it("restores saved settings without exposing the key and clears them across instances", async () => {
    const file = settingsFile();
    const settings = modelSettings(file);
    expect(() => settings.selection()).toThrow(ModelNotConfigured);
    expect(() => settings.save(flash)).toThrow(ModelNotConfigured);
    expect(settings.save({ ...flash, apiKey: "sk-test" })).toEqual({
      ...flash, baseUrl: "https://api.deepseek.com", hasApiKey: true,
    });
    const before = readFileSync(file, "utf8");
    expect(before).not.toContain("sk-test");
    expect(JSON.parse(before)).not.toHaveProperty("apiKey");
    expect(JSON.parse(before)).toMatchObject({ encryptedKey: { scheme: "aes-256-gcm" } });
    const reopened = modelSettings(file);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const catalog = await reopened.catalog();
    expect(catalog.current).toEqual(reopened.status());
    expect(JSON.stringify(catalog)).not.toContain("sk-test");
    expect(catalog.providers[0]?.models.map(item => item.id)).toEqual(expect.arrayContaining([flash.model, pro.model]));
    for (const model of catalog.providers[0]!.models.filter(item => [flash.model, pro.model].some(id => id === item.id))) {
      expect(model.thinking.map(level => level.value)).toEqual(["low", "high", "max"]);
      expect(model.defaultThinking).toBe("high");
    }
    expect(reopened.status()).toEqual(settings.status());
    for (const thinking of ["low", "high", "max"] as const) {
      const turn = reopened.selection({ model: pro.model, thinking });
      expect(turn.model.modelId).toBe(pro.model);
      expect(turn.providerOptions.deepseek).toEqual({ thinking: { type: "enabled" }, reasoningEffort: thinking });
    }
    expect(reopened.selection().model.modelId).toBe(flash.model);
    expect(reopened.save(pro)).toMatchObject({ ...pro, hasApiKey: true });
    expect(JSON.parse(readFileSync(file, "utf8")).encryptedKey).toEqual(JSON.parse(before).encryptedKey);
    reopened.clear();
    expect(settings.status()).toMatchObject({ ...flash, hasApiKey: false });
    expect(() => settings.selection()).toThrow(ModelNotConfigured);
    expect(() => settings.save({ ...flash, model: "deepseek-chat" })).toThrow();
    expect(modelInput.safeParse({ ...flash, baseUrl: "https://other.example" }).success).toBe(false);
  });

  it("migrates the previous plain configuration by atomically replacing it with ciphertext", () => {
    const file = settingsFile();
    const contents = JSON.stringify({ ...pro, apiKey: "sk-legacy" });
    writeFileSync(file, contents);
    const settings = modelSettings(file);
    vi.stubEnv("NAVO_MODEL_MASTER_KEY", "invalid");
    expect(() => settings.status()).toThrow(ModelKeyStorageError);
    expect(readFileSync(file, "utf8")).toBe(contents);
    vi.stubEnv("NAVO_MODEL_MASTER_KEY", "ad".repeat(32));
    expect(settings.status()).toMatchObject({ ...pro, hasApiKey: true });
    const migrated = readFileSync(file, "utf8");
    expect(migrated).not.toContain("sk-legacy");
    expect(decryptKey(JSON.parse(migrated).encryptedKey)).toBe("sk-legacy");
    vi.stubEnv("NAVO_MODEL_MASTER_KEY", "cf".repeat(32));
    expect(() => settings.selection()).toThrow(ModelKeyStorageError);
    expect(readFileSync(file, "utf8")).toBe(migrated);
  });

  it.runIf(process.platform === "win32")("protects and restores a key with the current Windows user", () => {
    vi.stubEnv("NAVO_MODEL_MASTER_KEY", undefined);
    const key = encryptKey("sk-test-dpapi");
    expect(key.scheme).toBe("windows-dpapi");
    expect(Buffer.from(key.ciphertext, "base64").includes(Buffer.from("sk-test-dpapi"))).toBe(false);
    expect(decryptKey(key)).toBe("sk-test-dpapi");
  });

  it("registers independent adapters and rejects duplicate IDs", () => {
    const second = { ...deepseek, id: "other", defaultModel: "new-id", descriptions: new Map() };
    const registered = registerProviders([deepseek, second]);
    expect(registered.size).toBe(2);
    expect(describeProvider(registered.get("other")!).models[0]?.id).toBe("new-id");
    expect(() => registerProviders([second, second])).toThrow("Duplicate provider");
  });

  it("discovers new models and efforts, persists selection and sends the exact wire value", async () => {
    const file = settingsFile();
    const settings = modelSettings(file);
    const data = [
      { id: "next", name: "Next", effort: { supported_levels: ["low", "future"], default_level: "future" } },
      { id: "plain", effort: { supported_levels: [] } },
      { id: "image-only", output_modalities: ["image"] },
    ];
    const request = vi.fn<typeof fetch>().mockImplementation(async () => Response.json({ data }));
    vi.stubGlobal("fetch", request);
    await settings.catalog();
    expect(request).not.toHaveBeenCalled();
    settings.save({ ...flash, apiKey: "sk-discover" });
    const [catalog] = await Promise.all([settings.catalog(), settings.catalog()]);
    await settings.catalog();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[0]).toBe("https://api.deepseek.com/models");
    expect(new Headers(request.mock.calls[0]?.[1]?.headers).get("authorization")).toBe("Bearer sk-discover");
    expect(catalog.source).toBe("remote");
    expect(catalog.providers[0]?.models.map(item => item.id)).toEqual(["next", "plain"]);
    expect(catalog.providers[0]?.models[0]?.defaultThinking).toBe("future");
    const choice = { provider: "deepseek", model: "next", thinking: "future" };
    expect(() => settings.prefer({ ...choice, thinking: "high" })).toThrow();
    expect(() => settings.selection({ ...choice, provider: "other" })).toThrow();
    expect(() => settings.selection({ ...choice, model: "plain" })).toThrow();
    settings.prefer(choice);
    const reopened = modelSettings(file);
    expect((await reopened.catalog()).choice).toEqual(choice);
    const { model, providerOptions } = reopened.selection();
    request.mockResolvedValueOnce(Response.json({
      choices: [{ finish_reason: "stop", message: { role: "assistant", content: "OK" } }],
    }));
    await model.doGenerate({ prompt: [{ role: "user", content: [{ type: "text", text: "ping" }] }], providerOptions });
    expect(JSON.parse(String(request.mock.calls.at(-1)?.[1]?.body))).toMatchObject({
      model: "next", reasoning_effort: "future", thinking: { type: "enabled" },
    });
    reopened.clear();
    expect((await reopened.catalog()).choice).toBeUndefined();
  });

  it("ignores an outstanding response after replacing the credential", async () => {
    const settings = modelSettings(settingsFile());
    let finish!: (response: Response) => void;
    const delayed = new Promise<Response>(resolve => { finish = resolve; });
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockReturnValueOnce(delayed).mockRejectedValue(new Error("offline")));
    settings.save({ ...flash, apiKey: "sk-first" });
    const stale = settings.catalog();
    settings.save({ ...flash, apiKey: "sk-second" });
    finish(Response.json({ data: [{ id: "stale" }] }));
    await stale;
    const catalog = await settings.catalog();
    expect(catalog.source).toBe("mastra");
    expect(catalog.providers[0]?.models.map(item => item.id)).not.toContain("stale");
  });

  it("tests the draft against the official endpoint without replacing the saved configuration", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      choices: [{ finish_reason: "stop", message: { role: "assistant", content: "OK" } }],
    }));
    vi.stubGlobal("fetch", request);
    const settings = modelSettings(settingsFile());
    settings.save({ ...flash, apiKey: "sk-saved" });
    expect(await settings.test({ ...pro, apiKey: "sk-draft" }, new AbortController().signal)).toBe(true);
    const [url, init] = request.mock.calls[0]!;
    expect(String(url)).toBe("https://api.deepseek.com/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk-draft");
    expect(init?.redirect).toBe("error");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: pro.model, thinking: { type: "disabled" }, max_tokens: 16,
    });
    expect(settings.status()).toMatchObject(flash);
    request.mockResolvedValueOnce(Response.json({ error: { message: "upstream detail" } }, { status: 401 }));
    const failure = await settings.test(pro, new AbortController().signal).catch(modelFailure);
    expect(failure).toMatchObject({ code: "model-auth-failed" });
    expect(JSON.stringify(failure)).not.toContain("upstream detail");
    expect(new Headers(request.mock.calls[1]?.[1]?.headers).get("authorization")).toBe("Bearer sk-saved");
  });
});

function settingsFile() {
  const directory = mkdtempSync(join(tmpdir(), "navo-model-"));
  directories.push(directory);
  return join(directory, "model.json");
}
