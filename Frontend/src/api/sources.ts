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
    readonly images?: readonly string[];
    readonly tags?: readonly string[];
    readonly ipLocation?: string;
    readonly comments?: readonly { readonly author?: string; readonly content: string; readonly likes?: number }[];
  };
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
