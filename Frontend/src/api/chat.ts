import { api, HttpError, parseFailure, paths } from "./api";
import { readEvents } from "./stream";

export const chatMessageLimit = 16_000;

export interface ChatThread {
  readonly id: string;
  readonly title?: string;
}

export interface ChatMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly text: string;
}

interface StoredMessage {
  readonly id: string;
  readonly role: string;
  readonly content: string | {
    readonly parts?: readonly { type: string; text?: string }[];
    readonly content?: string;
  };
}

export async function listChatThreads(page: number, signal: AbortSignal) {
  const { data } = await api.get<{ threads: ChatThread[]; hasMore: boolean }>(paths.chat.threads, {
    params: { page },
    signal,
  });
  return data;
}

export async function readChatMessages(threadId: string, page: number, signal: AbortSignal) {
  const { data } = await api.get<{ messages: StoredMessage[]; hasMore: boolean }>(paths.chat.messages(threadId), {
    params: { page },
    signal,
  });
  const messages = data.messages.flatMap(({ id, role, content }): ChatMessage[] => {
    if (role !== "user" && role !== "assistant") return [];
    const text = typeof content === "string" ? content
      : content.parts?.filter(part => part.type === "text").map(part => part.text ?? "").join("") || content.content;
    return text ? [{ id, role, text }] : [];
  });
  return { messages, hasMore: data.hasMore };
}

export async function createChatThread(prompt: string, signal: AbortSignal): Promise<string> {
  const title = Array.from(prompt).slice(0, 48).join("");
  const { data } = await api.post<{ id?: unknown }>(paths.chat.threads, { title }, { signal });
  if (typeof data?.id !== "string" || !data.id) throw new Error("Invalid chat thread");
  return data.id;
}

export interface ChatModelChoice {
  readonly provider: string;
  readonly model: string;
  readonly thinking: string;
}

export async function streamChatTurn(
  threadId: string,
  turnId: string,
  message: string,
  choice: ChatModelChoice,
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<"completed" | "cancelled"> {
  const response = await api.post<ReadableStream<Uint8Array<ArrayBuffer>> | null>(
    paths.chat.turn(threadId, turnId),
    { message, choice },
    { responseType: "stream", signal },
  );
  for await (const { event, data } of readEvents<{ text?: unknown; status?: unknown }>(response, signal)) {
    if (event === "text" && typeof data?.text === "string") onText(data.text);
    if (event === "end") {
      if (data?.status === "completed" || data?.status === "cancelled") return data.status;
      if (data?.status === "failed") {
        throw new HttpError(0, parseFailure(data, "模型未完成回复，请重试。"));
      }
      break;
    }
  }
  throw new Error("Chat turn did not complete");
}
