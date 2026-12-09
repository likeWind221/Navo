import type { LLMAdapter } from "../../../llm/adapter.js";
import { LLMProviderError } from "../../../llm/errors.js";
import type { GenerateRequest, JsonObject, ModelEvent } from "../../../llm/types.js";
import { httpFailure, normalizeApiKey, normalizeBaseUrl } from "./http.js";
import { serializeChatCompletionsRequest } from "./request.js";
import { translateChatCompletionsSse, type ChatCompletionsStreamOptions } from "./stream.js";

export interface ChatCompletionsConnection {
  readonly baseUrl: string;
  readonly apiKey?: string;
  readonly fetch?: typeof fetch;
}

export abstract class ChatCompletionsAdapter implements LLMAdapter {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchImpl: typeof fetch;

  protected constructor(
    connection: ChatCompletionsConnection,
    private readonly streamOptions: ChatCompletionsStreamOptions,
    private readonly requestFields: JsonObject,
  ) {
    const { errorLabel } = streamOptions;
    this.baseUrl = normalizeBaseUrl(connection.baseUrl, errorLabel);
    this.apiKey = normalizeApiKey(connection.apiKey, errorLabel);
    this.fetchImpl = connection.fetch ?? fetch;
  }

  async *stream(request: GenerateRequest): AsyncGenerator<ModelEvent> {
    const { errorLabel } = this.streamOptions;
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          accept: "text/event-stream",
          "content-type": "application/json",
          ...(this.apiKey === undefined ? {} : { authorization: `Bearer ${this.apiKey}` }),
        },
        body: JSON.stringify({
          ...serializeChatCompletionsRequest(request, { reasoningField: "reasoning_content" }),
          ...this.requestFields,
        }),
        ...(request.signal === undefined ? {} : { signal: request.signal }),
      });
    } catch (cause: unknown) {
      if (request.signal?.aborted) throw cause;
      throw new LLMProviderError("TRANSPORT", `${errorLabel} API request could not be reached.`, { cause });
    }
    if (!response.ok) throw await httpFailure(response, errorLabel);
    if (response.body === null) {
      throw new LLMProviderError("EMPTY_RESPONSE", `${errorLabel} API returned no response body.`);
    }
    yield* translateChatCompletionsSse(response.body, this.streamOptions);
  }
}
