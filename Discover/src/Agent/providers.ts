import { DeepSeekAdapter } from "./adapters/deepseek.js";
import { QwenChatCompletionsAdapter } from "./adapters/qwen.js";
import { OpenAIAdapter } from "./adapters/openai.js";
import { ChatGPTAuth } from "./auth/chatgpt.js";
import type { KernelHostConfig, KernelHostGraphAdapterConfig } from "../host/config.js";
import type { LLMAdapter } from "../llm/adapter.js";

export interface ModelBinding {
  readonly provider: string;
  readonly adapter: LLMAdapter;
}

export function hostModels(config: KernelHostConfig): ModelBinding[] {
  const main = createMainAdapter(config);
  const bindings: ModelBinding[] = [];
  if (main.adapter !== undefined) bindings.push({ provider: config.provider, adapter: main.adapter });
  if (config.graph !== undefined) {
    const graph = createGraphAdapter(config.graph.adapter, config, main);
    if (graph.adapter !== undefined) bindings.push({ provider: config.graph.model.provider, adapter: graph.adapter });
  }
  return bindings;
}

interface AdapterHandle {
  readonly adapter?: QwenChatCompletionsAdapter | OpenAIAdapter | DeepSeekAdapter;
  readonly auth?: ChatGPTAuth;
}

function createMainAdapter(config: KernelHostConfig): AdapterHandle {
  if (config.provider === "deepseek") return config.adapter.apiKey === undefined ? {} : { adapter: new DeepSeekAdapter(config.adapter) };
  if (config.provider === "qwen") return { adapter: new QwenChatCompletionsAdapter(config.adapter) };
  const auth = new ChatGPTAuth({ home: config.adapter.home,
    openBrowser: async () => { throw new Error("Run pnpm chatgpt login before using the Host."); } });
  return { auth, adapter: new OpenAIAdapter({ auth,
    ...(config.adapter.accountId === undefined ? {} : { accountId: config.adapter.accountId }),
  }) };
}

function createGraphAdapter(
  graph: KernelHostGraphAdapterConfig,
  config: KernelHostConfig,
  main: AdapterHandle,
): AdapterHandle {
  if (graph.provider === "deepseek") return { adapter: new DeepSeekAdapter(graph) };
  if (graph.provider === "qwen") {
    if (config.provider === "qwen" && sameQwenConnection(config.adapter, graph)) return main;
    return { adapter: new QwenChatCompletionsAdapter(graph) };
  }
  if (config.provider === "openai" && graph.home === config.adapter.home
    && graph.accountId === config.adapter.accountId && main.auth !== undefined) return main;
  const auth = new ChatGPTAuth({ home: graph.home,
    openBrowser: async () => { throw new Error("Run pnpm chatgpt login before using the Host."); } });
  return { auth, adapter: new OpenAIAdapter({ auth,
    ...(graph.accountId === undefined ? {} : { accountId: graph.accountId }),
  }) };
}

function sameQwenConnection(
  main: Extract<KernelHostConfig, { provider: "qwen" }>['adapter'],
  graph: Extract<KernelHostGraphAdapterConfig, { provider: "qwen" }>,
): boolean {
  return normalizeUrl(main.baseUrl) === normalizeUrl(graph.baseUrl)
    && main.apiKey === graph.apiKey && main.enableThinking === graph.enableThinking;
}

function normalizeUrl(value: string): string {
  return new URL(value).href.replace(/\/$/, "");
}
