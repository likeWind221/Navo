import { ChatCompletionsAdapter, type ChatCompletionsConnection } from "../protocols/completions/adapter.js";

export interface QwenChatAdapterConfig extends ChatCompletionsConnection {
  /** Qwen chat-template control; defaults to false for visible-answer reliability. */
  readonly enableThinking?: boolean;
}

/** OpenAI-compatible Chat Completions SSE adapter used by Qwen/vLLM hosts. */
export class QwenChatCompletionsAdapter extends ChatCompletionsAdapter {
  constructor(config: QwenChatAdapterConfig) {
    super(config, {
      errorLabel: "Qwen",
      reasoningField: "reasoning",
      generatedToolCallIdPrefix: "qwen-generated",
    }, {
      chat_template_kwargs: { enable_thinking: config.enableThinking ?? false },
    });
  }
}
