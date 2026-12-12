import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";
import { defaultProvider, describeProvider, providers } from "./provider/index.js";
import { decryptKey, encryptKey, ModelKeyStorageError, protectedKey } from "./secrets.js";

const apiKey = z.string().trim().min(1).max(512).regex(/^[!-~]+$/);
const providerId = z.string().refine(value => providers.has(value));
const modelId = z.string().trim().min(1).max(256);
export const modelChoice = z.object({
  provider: providerId,
  model: modelId,
  thinking: z.string().max(64),
}).strict();
type Choice = z.infer<typeof modelChoice>;
export class InvalidChoice extends Error {}

export const modelInput = z.object({
  provider: providerId,
  model: modelId,
  apiKey: apiKey.optional(),
}).strict();
const storedModel = modelInput.omit({ apiKey: true }).extend({ encryptedKey: protectedKey });
const legacyModel = modelInput.required();

type ModelInput = z.infer<typeof modelInput>;
type StoredModel = z.infer<typeof storedModel>;

export class ModelNotConfigured extends Error {}

export function modelSettings(file = process.env.NAVO_MODEL_CONFIG || join(homedir(), ".navo", "mastra", "model.json")) {
  const path = resolve(file);

  const preferencePath = `${path}.choice.json`;
  let active = [...providers.values()].map(provider => describeProvider(provider));
  let pending: Promise<void> | undefined;
  let nextRefresh = 0;
  let version = 0;
  let source = "mastra";

  function write(config: StoredModel | Choice, destination = path): void {
    mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
    const temporary = `${destination}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, JSON.stringify(config), { mode: 0o600, flag: "wx" });
      renameSync(temporary, destination);
    } finally {
      rmSync(temporary, { force: true });
    }
  }

  function read(): StoredModel | undefined {
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
      throw error;
    }
    const encrypted = storedModel.safeParse(value);
    if (encrypted.success) return encrypted.data;
    const { provider, model, apiKey } = legacyModel.parse(value);
    const migrated = { provider, model, encryptedKey: encryptKey(apiKey) };
    write(migrated);
    return migrated;
  }

  function preference() {
    try {
      const value = modelChoice.safeParse(JSON.parse(readFileSync(preferencePath, "utf8")));
      return value.success && valid(value.data) ? value.data : undefined;
    } catch (error) {
      if (error instanceof SyntaxError || (error instanceof Error && "code" in error && error.code === "ENOENT")) return;
      throw error;
    }
  }

  function find(provider: string, model: string) {
    return active.find(item => item.id === provider)?.models.find(item => item.id === model);
  }

  function valid(choice: Choice) {
    const model = find(choice.provider, choice.model);
    return model && (model.thinking.length ? model.thinking.some(item => item.value === choice.thinking) : choice.thinking === "");
  }

  function reset() {
    version++;
    pending = undefined;
    nextRefresh = 0;
    active = [...providers.values()].map(provider => describeProvider(provider));
    source = "mastra";
    rmSync(preferencePath, { force: true });
  }

  async function refresh(config: StoredModel, generation: number) {
    const provider = providers.get(config.provider)!;
    try {
      const remote = await provider.discover(decryptKey(config.encryptedKey), AbortSignal.timeout(5000));
      if (!remote.length) throw new Error("Empty catalog");
      if (generation !== version) return;
      const descriptor = describeProvider(provider, remote);
      active = active.map(item => item.id === provider.id ? descriptor : item);
      source = "remote";
    } catch {
      if (generation === version) source = source === "mastra" ? "mastra" : "cached";
    }
  }

  return {
    async catalog() {
      const config = read();
      if (config && !pending && Date.now() >= nextRefresh) {
        const generation = version;
        nextRefresh = Date.now() + 60_000;
        pending = refresh(config, generation).finally(() => {
          if (generation === version) pending = undefined;
        });
      }
      await pending;
      return { current: publicSettings(read()), providers: active, choice: preference(), source };
    },
    prefer(choice: Choice) {
      if (!valid(choice)) throw new InvalidChoice();
      write(choice, preferencePath);
      return choice;
    },
    status() {
      return publicSettings(read());
    },
    save({ provider, model, apiKey }: ModelInput) {
      const previous = read();
      if (!find(provider, model)) throw new InvalidChoice();
      const encryptedKey = apiKey === undefined
        ? previous?.provider === provider ? previous.encryptedKey : undefined
        : encryptKey(apiKey);
      if (!encryptedKey) throw new ModelNotConfigured();
      const next = { provider, model, encryptedKey };
      write(next);
      if (apiKey !== undefined || previous?.provider !== provider) reset();
      else if (previous.model !== model) rmSync(preferencePath, { force: true });
      return publicSettings(next);
    },
    clear() {
      rmSync(path, { force: true });
      reset();
      return publicSettings(undefined);
    },
    selection(choice?: Omit<Choice, "provider"> & { provider?: string | undefined }) {
      const config = read();
      if (!config) throw new ModelNotConfigured();
      const selected = choice ? { ...choice, provider: choice.provider ?? config.provider } : preference();
      if (selected && (selected.provider !== config.provider || !valid(selected))) throw new InvalidChoice();
      const id = selected?.model ?? config.model;
      if (!find(config.provider, id)) throw new InvalidChoice();
      return providers.get(config.provider)!.select(decryptKey(config.encryptedKey), id, selected?.thinking);
    },
    async test(input: ModelInput, signal: AbortSignal) {
      if (!find(input.provider, input.model)) throw new InvalidChoice();
      const stored = input.apiKey === undefined ? read() : undefined;
      const key = input.apiKey ?? (stored?.provider === input.provider && decryptKey(stored.encryptedKey));
      if (!key) throw new ModelNotConfigured();
      const { model, providerOptions } = providers.get(input.provider)!.select(key, input.model);
      const result = await model.doGenerate({
        prompt: [{ role: "user", content: [{ type: "text", text: "Reply with OK." }] }],
        maxOutputTokens: 16,
        abortSignal: signal,
        providerOptions,
      });
      return result.finishReason.unified === "stop"
        && result.content.some(part => part.type === "text" && part.text.trim() !== "");
    },
  };
}

function publicSettings(config: StoredModel | undefined) {
  return {
    provider: config?.provider ?? defaultProvider.id,
    model: config?.model ?? defaultProvider.defaultModel,
    baseUrl: providers.get(config?.provider ?? defaultProvider.id)!.baseUrl,
    hasApiKey: config !== undefined,
  };
}

export function modelFailure(error: unknown) {
  if (error instanceof InvalidChoice) return { code: "invalid-model-choice", message: "模型或思考强度不可用，请重新选择。" };
  if (error instanceof ModelNotConfigured) {
    return { code: "model-not-configured", message: "请先在设置中配置 模型服务的 API Key。" };
  }
  if (error instanceof ModelKeyStorageError) {
    return { code: "model-storage-failed", message: error.message };
  }
  if (error instanceof Error && "statusCode" in error) {
    switch (error.statusCode) {
      case 401:
      case 403:
        return { code: "model-auth-failed", message: "模型服务拒绝了请求，请检查 API Key 和权限。" };
      case 402:
        return { code: "model-insufficient-balance", message: "模型服务账户余额不足。" };
      case 429:
        return { code: "model-rate-limited", message: "模型服务请求过于频繁，请稍后重试。" };
    }
  }
  return { code: "model-request-failed", message: "模型服务请求失败，请检查网络和模型配置后重试。" };
}
