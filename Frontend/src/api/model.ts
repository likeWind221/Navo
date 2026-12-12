import type { ChatModelChoice } from "./chat";
import { api, paths } from "./api";

export type ModelId = string;

export interface CatalogModel {
  id: ModelId;
  name: string;
  description: string;
  defaultThinking: string;
  thinking: readonly { value: string; label: string }[];
}

export interface ModelCatalog {
  current: ModelSettings;
  choice?: ChatModelChoice;
  source: "remote" | "cached" | "mastra";
  providers: readonly { id: string; name: string; baseUrl: string; models: readonly CatalogModel[] }[];
}

export async function saveModelChoice(choice: ChatModelChoice) {
  await api.put(paths.model.choice, choice, { timeout: 5000 });
}

export async function readModelCatalog(signal: AbortSignal) {
  const { data } = await api.get<ModelCatalog>(paths.model.catalog, { signal });
  if (!data.providers?.some(provider => provider.models.length)) throw new Error("没有可用模型");
  return data;
}

export interface ModelSettings {
  readonly provider: string;
  readonly model: ModelId;
  readonly baseUrl: string;
  readonly hasApiKey: boolean;
}

interface ModelInput {
  readonly provider: string;
  readonly model: ModelId;
  readonly apiKey?: string;
}

export async function readModelSettings(signal: AbortSignal) {
  const { data } = await api.get<ModelSettings>(paths.model.settings, { signal });
  return data;
}

export async function saveModelSettings(input: ModelInput, signal: AbortSignal) {
  const { data } = await api.put<ModelSettings>(paths.model.settings, input, { signal });
  return data;
}

export async function clearModelSettings(signal: AbortSignal) {
  const { data } = await api.delete<ModelSettings>(paths.model.settings, { signal });
  return data;
}

export async function testModelSettings(input: ModelInput, signal: AbortSignal) {
  await api.post<{ ok: true }>(paths.model.test, input, { signal });
}
