import { chatHeaders } from "./hostIdentity";
import { api, HttpError, parseFailure, paths } from "./api";
import { mapSourceEntry, type FeedEntryV1 } from "./feed";
import { readEvents } from "./stream";

export const chatMessageLimit = 16_000;

export interface ChatThread {
  readonly id: string;
  readonly title?: string;
}

export interface ChatMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly parts: readonly ChatPart[];
}

interface StoredMessage {
  readonly id: string;
  readonly role: string;
  readonly content: string | {
    readonly parts?: readonly unknown[];
    readonly content?: string;
  };
}

export async function listChatThreads(page: number, signal: AbortSignal) {
  const { data } = await api.get<{ threads: ChatThread[]; hasMore: boolean }>(paths.chat.threads, {
    headers: chatHeaders(), params: { page },
    signal,
  });
  return data;
}

export async function readChatMessages(threadId: string, page: number, signal: AbortSignal) {
  const { data } = await api.get<{ messages: StoredMessage[]; hasMore: boolean }>(paths.chat.messages(threadId), {
    headers: chatHeaders(), params: { page },
    signal,
  });
  const messages = data.messages.flatMap(({ id, role, content }): ChatMessage[] => {
    if (role !== "user" && role !== "assistant") return [];
    const parts: ChatPart[] = [];
    if (typeof content !== "string") {
      for (const raw of content.parts ?? []) {
        const part = parsePart((raw as { type?: unknown } | null)?.type, raw);
        if (part && (role === "assistant" || part.type === "text")) appendPart(parts, part);
      }
    }
    const fallback = typeof content === "string" ? content : content.content;
    if (!parts.some(part => part.type === "text" || part.type === "post") && typeof fallback === "string" && fallback) {
      parts.push({ type: "text", text: fallback });
    }
    return parts.length ? [{ id, role, parts }] : [];
  });
  return { messages, hasMore: data.hasMore };
}

export async function createChatThread(prompt: string, signal: AbortSignal): Promise<string> {
  const title = Array.from(prompt).slice(0, 48).join("");
  const { data } = await api.post<{ id?: unknown }>(paths.chat.threads, { title }, { headers: chatHeaders(), signal });
  if (typeof data?.id !== "string" || !data.id) throw new Error("Invalid chat thread");
  return data.id;
}

export type SourceScope = "auto" | "all" | "xiaohongshu" | "none";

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
  onPart: (part: ChatPart) => void,
  onStatus: (status: "thinking" | "processing") => void,
  source?: SourceScope,
): Promise<"completed" | "cancelled"> {
  const response = await api.post<ReadableStream<Uint8Array<ArrayBuffer>> | null>(
    paths.chat.turn(threadId, turnId),
    { message, choice, source },
    { headers: chatHeaders(), responseType: "stream", signal },
  );
  for await (const { event, data } of readEvents<{ text?: unknown; status?: unknown }>(response, signal)) {
    if (event === "status" && (data?.status === "thinking" || data?.status === "processing")) {
      onStatus(data.status);
    }
    const part = parsePart(event, data);
    if (part) onPart(part);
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

export type ChatPart =
  | { type: "post"; version: 1; ref?: string; display?: "card" | "inline"; capturedAt: string; entry: FeedEntryV1 & { sourceId: string } }
  | { type: "summary" | "text" | "reasoning"; text: string; startedAt?: number; elapsed?: number }
  | { type: "tool-call"; id: string; name: string; args: unknown }
  | { type: "tool-result"; id: string; result: unknown };

function parsePart(type: unknown, raw: unknown): ChatPart | undefined {
  if (!raw || typeof raw !== "object") return;
  const data = raw as Record<string, unknown>;
  if ((type === "summary" || type === "reasoning" || type === "text") && typeof data.text === "string" && data.text) {
    return { type, text: data.text };
  }
  if (type === "post" && data.version === 1 && typeof data.capturedAt === "string" && Number.isFinite(Date.parse(data.capturedAt))) {
    const rawEntry = data.entry;
    if (!rawEntry || typeof rawEntry !== "object" || !("sourceId" in rawEntry)
      || typeof rawEntry.sourceId !== "string" || !rawEntry.sourceId.trim()) return;
    const entry = mapSourceEntry(rawEntry, rawEntry.sourceId);
    if (entry?.originalUrl && URL.canParse(entry.originalUrl) && /^https?:\/\//iu.test(entry.originalUrl)) {
      return { type, version: 1, capturedAt: data.capturedAt, entry,
          ...(data.display === "inline" ? { display: "inline" as const } : {}),
        ...(typeof data.ref === "string" && /^P[1-9]\d{0,14}$/u.test(data.ref) ? { ref: data.ref } : {}) };
    }
    return;
  }
  if (typeof data.id !== "string" || !data.id) return;
  if (type === "tool-call" && typeof data.name === "string") {
    return { type, id: data.id, name: data.name, args: data.args };
  }
  if (type === "tool-result") return { type, id: data.id, result: data.result };
  return undefined;
}

export function appendPart(parts: ChatPart[], part: ChatPart): void {
  const last = parts.at(-1);
  if ("text" in part && last?.type === part.type) {
    parts[parts.length - 1] = { ...last, text: last.text + part.text };
  } else {
    parts.push(part);
  }
}
