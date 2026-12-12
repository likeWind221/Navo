import type { LanguageModelV3, SharedV3ProviderOptions } from "@ai-sdk/provider";
import { getModelReasoningOptions, getProviderConfig } from "@mastra/core/llm";
import { deepseek } from "./deepseek.js";

export interface ModelInfo {
  id: string;
  name?: string | undefined;
  levels?: string[] | undefined;
  defaultLevel?: string | undefined;
}

const labels = new Map([
  ["minimal", "最低"], ["low", "低"], ["medium", "中"], ["high", "高"],
  ["xhigh", "超高"], ["max", "最高"], ["ultra", "极高"],
]);

export interface ProviderAdapter {
  id: string;
  baseUrl: string;
  defaultModel: string;
  descriptions: ReadonlyMap<string, { name: string; description: string }>;
  discover: (apiKey: string, signal: AbortSignal) => Promise<ModelInfo[]>;
  select: (apiKey: string, model: string, effort?: string) => { model: LanguageModelV3; providerOptions: SharedV3ProviderOptions };
}

export function registerProviders<T extends ProviderAdapter>(entries: readonly T[]) {
  const registry = new Map<string, T>();
  for (const entry of entries) {
    if (registry.has(entry.id)) throw new Error(`Duplicate provider: ${entry.id}`);
    registry.set(entry.id, entry);
  }
  return registry;
}

const adapters = [deepseek] as const;
export const providers = registerProviders<typeof adapters[number]>(adapters);
export const defaultProvider = adapters[0];

export function describeProvider(provider: ProviderAdapter, remote?: ModelInfo[]) {
  const { id, descriptions } = provider;
  const config = getProviderConfig(id);
  const list: ModelInfo[] = remote ?? [...new Set([provider.defaultModel, ...descriptions.keys(), ...(config?.models ?? [])])]
    .map(model => ({ id: model }));
  const models = [...new Map(list.map(item => [item.id, item])).values()].map(item => {
    const details = descriptions.get(item.id);
    const levels = item.levels ?? getModelReasoningOptions(`${id}/${item.id}`)
      ?.find(option => option.type === "effort")?.values ?? [];
    const thinking = [...new Set(levels)].filter(value => value !== "none")
      .map(value => ({ value, label: labels.get(value) ?? value }));
    const preferred = item.defaultLevel ?? "high";
    return {
      id: item.id, name: item.name || details?.name || item.id, description: details?.description ?? "",
      thinking, defaultThinking: thinking.find(level => level.value === preferred)?.value ?? thinking[0]?.value ?? "",
    };
  });
  return { id, name: config?.name ?? id, baseUrl: provider.baseUrl, models };
}
