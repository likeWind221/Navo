import { api, paths } from "./api.js";

// 查询内容源列表及连接状态。
export async function listSources(signal?: AbortSignal): Promise<SourceList> {
  const { data } = await api.get<SourceList>(paths.sources.list, abortOptions(signal));
  return data;
}

// 读取指定内容源的首页推荐。
export async function getSourceFeed(sourceId: string, signal?: AbortSignal): Promise<SourceFeed> {
  const { data } = await api.get<SourceFeed>(paths.sources.feed, { params: { sourceId }, ...abortOptions(signal) });
  return data;
}

// 按关键词搜索指定内容源。
export async function searchSource(sourceId: string, keyword: string, signal?: AbortSignal): Promise<SourceSearch> {
  const { data } = await api.post<SourceSearch>(paths.sources.search, { sourceId, keyword }, abortOptions(signal));
  return data;
}

// 读取指定内容条目的详情。
export async function getSourceDetail(input: SourceDetailRequest, signal?: AbortSignal): Promise<SourceDetail> {
  const { data } = await api.post<SourceDetail>(paths.sources.detail, input, abortOptions(signal));
  return data;
}

// 先交付正文，再交付完整详情。兼容只返回一次 JSON 的 Host。
export async function readPost(input: SourceDetailRequest, signal: AbortSignal, refresh: boolean,
  onBody: (entry: SourceDetail["entry"]) => void): Promise<SourceDetail["entry"]> {
  const { data, headers } = await api.post<ReadableStream<Uint8Array>>(paths.sources.detail, input, {
    signal, responseType: "stream",
    headers: { Accept: "application/x-ndjson", ...(refresh ? { "Cache-Control": "no-cache" } : {}) },
  });
  function parse(line: string) {
    const value = JSON.parse(line) as SourceDetail & { pendingComments?: boolean; error?: string };
    if (value.error) throw new Error(value.error);
    if (value.sourceId !== input.sourceId || value.entry?.id !== input.id) throw new Error("详情不匹配");
    return value;
  }
  if (!String(headers["content-type"]).includes("application/x-ndjson")) {
    return parse(await new Response(data).text()).entry;
  }
  const reader = data.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = done ? "" : lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const part = parse(line);
        if (!part.pendingComments) return part.entry;
        onBody(part.entry);
      }
      if (done) throw new Error("评论读取中断");
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

// 继续读取当前帖子已打开的评论会话。
export async function getComments(sourceId: string, id: string, cursor: string, signal: AbortSignal): Promise<CommentPage> {
  const { data } = await api.post<CommentPage>(paths.sources.comments, { sourceId, id, cursor }, { signal });
  if (!Array.isArray(data.comments)) throw new Error("评论响应无效");
  return data;
}

// 退出指定内容源的登录会话。
export async function logoutSource(sourceId: string, signal?: AbortSignal): Promise<void> {
  const { data } = await api.post<{ sourceId: string }>(paths.sources.logout, { sourceId }, abortOptions(signal));
  if (data?.sourceId !== sourceId) throw new Error("退出响应无效");
}

export async function loginSource(sourceId: string): Promise<SourceDescriptor> {
  const { data } = await api.post<SourceDescriptor>(paths.sources.login, { sourceId });
  if (data?.id !== sourceId || data.status !== "authorized") throw new Error("登录未完成");
  return data;
}

interface SourceList {
  readonly sources: readonly SourceDescriptor[];
}

export interface SourceDescriptor {
  readonly id: string;
  readonly name: string;
  readonly status: "not-connected" | "authorized" | "expired";
  readonly capabilities: readonly ("feed" | "search" | "detail" | "login")[];
  readonly accountName?: string;
}

export interface SourceFeed {
  readonly sourceId: string;
  readonly fetchedAt: string;
  readonly entries: readonly SourceEntry[];
}

export interface SourceSearch extends SourceFeed {
  readonly keyword: string;
}

export interface SourceDetailRequest {
  readonly sourceId: string;
  readonly id: string;
  readonly token?: string;
}

export interface SourceDetail {
  readonly sourceId: string;
  readonly fetchedAt: string;
  readonly entry: SourceEntry & {
    readonly description?: string;
    readonly nextCursor?: string;
    readonly commentStatus?: "ready" | "partial" | "empty" | "unavailable";
    readonly videoDuration?: number;
    readonly videoWidth?: number;
    readonly videoHeight?: number;
    readonly videoUrl?: string;
    readonly images?: readonly string[];
    readonly tags?: readonly string[];
    readonly ipLocation?: string;
    readonly comments?: readonly SourceComment[];
  };
}

export interface CommentPage {
  readonly comments: readonly SourceComment[];
  readonly nextCursor?: string;
}

export interface SourceComment {
  readonly replies?: readonly SourceComment[];
  readonly replyCount?: number;
  readonly id?: string;
  readonly authorId?: string;
  readonly avatarUrl?: string;
  readonly isAuthor?: boolean;
  readonly publishedAt?: string;
  readonly ipLocation?: string;
  readonly author?: string;
  readonly content: string;
  readonly likes?: number;
}

export interface SourceEntry {
  readonly id: string;
  readonly sourceId: string;
  readonly title: string;
  readonly type: "note" | "video" | "unknown";
  readonly url: string;
  readonly author?: { readonly id?: string; readonly name: string; readonly avatarUrl?: string };
  readonly cover?: string;
  readonly publishedAt?: string;
  readonly stats?: Readonly<Partial<Record<"likes" | "collections" | "comments" | "shares", number>>>;
}

function abortOptions(signal: AbortSignal | undefined): { signal: AbortSignal } | undefined {
  return signal ? { signal } : undefined;
}
