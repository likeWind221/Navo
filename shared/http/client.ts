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

export class HttpClient {
  constructor(private readonly fetcher: typeof fetch = (input, init) => globalThis.fetch(input, init)) {}

  async json<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await this.request(path, init);
    return response.json() as Promise<T>;
  }

  async *events<T>(path: string, init?: RequestInit): AsyncGenerator<{ event: string; data: T }> {
    const response = await this.request(path, init);
    if (response.body === null || !response.headers.get("content-type")?.startsWith("text/event-stream")) {
      throw new HttpError(502, { code: "invalid-output", message: "服务未返回事件流。" });
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      while (true) {
        init?.signal?.throwIfAborted();
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        let boundary = /\r?\n\r?\n/.exec(buffer);
        while (boundary !== null) {
          init?.signal?.throwIfAborted();
          if (boundary.index > 1_048_576) throw invalidEventSize();
          const frame = parseFrame(buffer.slice(0, boundary.index));
          buffer = buffer.slice(boundary.index + boundary[0].length);
          if (frame !== undefined) {
            if (frame.event === "error") throw new HttpError(0, parseFailure(frame.data, "操作失败。"));
            yield { event: frame.event, data: frame.data as T };
          }
          boundary = /\r?\n\r?\n/.exec(buffer);
        }
        if (buffer.length > 1_048_576) throw invalidEventSize();
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }

  private async request(path: string, init?: RequestInit): Promise<Response> {
    const headers = new Headers(init?.headers);
    if (init?.body !== undefined) headers.set("Content-Type", "application/json");
    const response = await this.fetcher(`/api/v1${path}`, { ...init, headers, redirect: "error" });
    if (!response.ok) {
      const data: unknown = await response.json().catch(() => null);
      throw new HttpError(response.status, parseFailure(data, `HTTP ${response.status}`));
    }
    return response;
  }
}

function invalidEventSize(): HttpError {
  return new HttpError(502, { code: "invalid-output", message: "服务返回的事件过大。" });
}

export function jsonBody(body: unknown, method = "POST", signal?: AbortSignal): RequestInit {
  return { method, body: JSON.stringify(body), ...(signal === undefined ? {} : { signal }) };
}

export function projectPath(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}`;
}

export function requestFailure(error: unknown): ApiFailure {
  if (error instanceof HttpError) return error.failure;
  if (error instanceof DOMException && error.name === "AbortError") return { code: "cancelled", message: "操作已取消。" };
  return { code: "host-unavailable", message: "无法连接 Navo Host。" };
}

export async function result<T, F>(work: Promise<T>, failure: (error: unknown) => F) {
  try {
    return { type: "ok", value: await work } as const;
  } catch (error) {
    return { type: "failed", failure: failure(error) } as const;
  }
}

function parseFrame(text: string): { event: string; data: unknown } | undefined {
  const fields = text.split(/\r?\n/);
  const data = fields.filter(field => field.startsWith("data:")).map(field => field.slice(5).replace(/^ /, ""));
  if (data.length === 0) return undefined;
  const event = fields.find(field => field.startsWith("event:"))?.slice(6).trim() || "message";
  try {
    return { event, data: JSON.parse(data.join("\n")) as unknown };
  } catch {
    throw new HttpError(502, { code: "invalid-output", message: "服务返回了无效事件。" });
  }
}

function parseFailure(value: unknown, fallback: string): ApiFailure {
  if (value !== null && typeof value === "object" && "code" in value && typeof value.code === "string"
    && "message" in value && typeof value.message === "string") {
    return { code: value.code, message: value.message,
      ...("details" in value && value.details !== null && typeof value.details === "object" && !Array.isArray(value.details)
        ? { details: value.details as Readonly<Record<string, unknown>> } : {}) };
  }
  return { code: "internal", message: fallback };
}
