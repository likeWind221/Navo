import { ChatCompletionsAdapter, type ChatCompletionsConnection } from "../protocols/completions/adapter.js";

export interface DeepSeekAdapterConfig extends ChatCompletionsConnection {
  readonly enableThinking?: boolean;
  readonly reasoningEffort?: "low" | "high" | "max";
}

export class DeepSeekAdapter extends ChatCompletionsAdapter {
  constructor(config: DeepSeekAdapterConfig) {
    const enableThinking = config.enableThinking ?? true;
    super(config, {
      errorLabel: "DeepSeek",
      reasoningField: "reasoning_content",
      generatedToolCallIdPrefix: "deepseek-generated",
    }, {
      thinking: { type: enableThinking ? "enabled" : "disabled" },
      ...(enableThinking ? { reasoning_effort: config.reasoningEffort ?? "high" } : {}),
    });
  }
}
