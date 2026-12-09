import { DeepSeekAdapter } from "./adapters/deepseek.js";
import { OpenAIAdapter } from "./adapters/openai.js";
import { QwenChatCompletionsAdapter } from "./adapters/qwen.js";
import { ChatGPTAuth } from "./auth/chatgpt.js";
import type { KernelHostConfig } from "../host/config.js";
import type { LLMAdapter } from "../llm/adapter.js";

export interface ModelBinding {
  readonly provider: string;
  readonly adapter: LLMAdapter;
}

function chatGPT(home: string, accountId?: string) {
  const auth = new ChatGPTAuth({
    home,
    async openBrowser() {
      throw new Error("Run pnpm chatgpt login before using the Host.");
    },
  });
  return new OpenAIAdapter(accountId === undefined ? { auth } : { auth, accountId });
}

function endpoint(url: string) {
  return new URL(url).href.replace(/\/$/, "");
}

export function hostModels(config: KernelHostConfig): ModelBinding[] {
  const { provider, adapter } = config;
  const main = provider === "deepseek"
    ? (adapter.apiKey === undefined ? undefined : new DeepSeekAdapter(adapter))
    : provider === "qwen" ? new QwenChatCompletionsAdapter(adapter)
    : chatGPT(adapter.home, adapter.accountId);
  const models: ModelBinding[] = main === undefined ? [] : [{ provider, adapter: main }];

  const graph = config.graph;
  if (graph === undefined) return models;

  const connection = graph.adapter;
  let graphAdapter: LLMAdapter;
  switch (connection.provider) {
    case "deepseek":
      graphAdapter = new DeepSeekAdapter(connection);
      break;
    case "qwen": {
      const reuse = provider === "qwen" && endpoint(adapter.baseUrl) === endpoint(connection.baseUrl)
        && adapter.apiKey === connection.apiKey && adapter.enableThinking === connection.enableThinking;
      graphAdapter = (reuse ? main : undefined) ?? new QwenChatCompletionsAdapter(connection);
      break;
    }
    default: {
      const reuse = provider === "openai" && adapter.home === connection.home && adapter.accountId === connection.accountId;
      graphAdapter = (reuse ? main : undefined) ?? chatGPT(connection.home, connection.accountId);
      break;
    }
  }
  models.push({ provider: graph.model.provider, adapter: graphAdapter });
  return models;
}
