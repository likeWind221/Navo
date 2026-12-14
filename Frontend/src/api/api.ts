import axios from "axios";

export const paths = {
  identity: "/navo/v1/identity",
  model: {
    catalog: "/navo/v1/settings/model/catalog",
    choice: "/navo/v1/settings/model/choice",
    settings: "/navo/v1/settings/model",
    test: "/navo/v1/settings/model/test",
  },
  chat: {
    threads: "/navo/v1/chat/threads",
    messages: (threadId: string) => `/navo/v1/chat/threads/${encodeURIComponent(threadId)}/messages`,
    turn: (threadId: string, turnId: string) =>
      `/navo/v1/chat/threads/${encodeURIComponent(threadId)}/turns/${encodeURIComponent(turnId)}`,
  },
  sources: {
    list: "/navo/v1/sources",
    feed: "/navo/v1/feed",
    search: "/navo/v1/search",
    detail: "/navo/v1/detail",
    comments: "/navo/v1/comments",
    login: "/navo/v1/login",
    logout: "/navo/v1/logout",
  },
  preview: {
    search: "/api/v1/feed/search",
    cache: "/api/v1/feed/cache",
  },
} as const;

export const api = axios.create({
  adapter: "fetch",
  withCredentials: false,
  responseType: "json",
  fetchOptions: { redirect: "error" },
  transitional: { silentJSONParsing: false },
});

api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError<unknown>(error)) throw error;
  const response = error.response;
  if (error.cause instanceof SyntaxError && (response === undefined || response.status < 300)) throw error.cause;
  if (response === undefined) throw error;
  const data = response.data instanceof ReadableStream
    ? await new Response(response.data).json().catch(() => null)
    : response.data;
  throw new HttpError(response.status, parseFailure(data, `HTTP ${response.status}`));
});

export interface ApiFailure {
  readonly code: string;
  readonly message: string;
  readonly details?: Readonly<Record<string, unknown>>;
}

export class HttpError extends Error {
  constructor(readonly status: number, readonly failure: ApiFailure) {
    super(failure.message);
  }
}

export function requestFailure(error: unknown): ApiFailure {
  if (error instanceof HttpError) return error.failure;
  if (axios.isCancel(error) || (error instanceof DOMException && error.name === "AbortError")) {
    return { code: "cancelled", message: "操作已取消。" };
  }
  return { code: "host-unavailable", message: "无法连接 Navo Host。" };
}

export function parseFailure(value: unknown, fallback: string): ApiFailure {
  if (value !== null && typeof value === "object" && "code" in value && typeof value.code === "string"
    && "message" in value && typeof value.message === "string") {
    return { code: value.code, message: value.message,
      ...("details" in value && value.details !== null && typeof value.details === "object" && !Array.isArray(value.details)
        ? { details: value.details as Readonly<Record<string, unknown>> } : {}) };
  }
  return { code: "internal", message: fallback };
}
