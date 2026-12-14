import { HttpError, api, paths } from "./api.js";
import { getSourceFeed, searchSource } from "./sources.js";

export type FeedRequest = { readonly keyword: string } | { readonly cache: true } | SourceFeedRequest;

type SourceFeedRequest = { readonly recommendations: true } | { readonly sourceKeyword: string };

export interface FeedSnapshotV1 {
  readonly source: FeedSourceV1;
  readonly entries: readonly FeedEntryV1[];
}

export interface FeedSourceV1 {
  readonly id: string;
  readonly name: string;
  readonly mode: "example" | "connected";
  readonly authorization: "not-connected" | "authorized" | "expired";
}

export interface FeedEntryV1 {
  readonly sourceId?: string;
  readonly type?: "note" | "video" | "unknown";
  readonly id: string;
  readonly title: string;
  readonly summary?: string;
  readonly author?: string;
  readonly authorAvatarUrl?: string;
  readonly likes?: number;
  readonly date?: string;
  readonly topic?: string;
  readonly coverUrl?: string;
  readonly exampleCover?: number;
  readonly originalUrl?: string;
}

export const feedKeywordLimit = 200;

const sourceErrors: Partial<Record<number, string>> = {
  409: "请扫码登录小红书。",
  503: "小红书要求安全验证，请处理后重试。",
};

// 搜索或读取示例笔记，或请求小红书首页推荐和关键词结果。
export async function requestFeed(request: FeedRequest, signal: AbortSignal): Promise<FeedSnapshotV1> {
  if ("recommendations" in request || "sourceKeyword" in request) return requestSourceFeed(request, signal);
  const { data: value } = "cache" in request
    ? await api.get<unknown>(paths.preview.cache, { signal })
    : await api.post<unknown>(paths.preview.search, { keyword: request.keyword }, { signal });
  if (!isFeedSnapshot(value)) throw new FeedResponseError("Invalid Feed response.");
  return value;
}

// 调用小红书推荐或关键词检索接口，并转换为页面条目。
async function requestSourceFeed(request: SourceFeedRequest, signal: AbortSignal): Promise<FeedSnapshotV1> {
  const sourceId = "xiaohongshu";
  const search = "sourceKeyword" in request;
  const operation = search ? "搜索" : "推荐读取";
  let value: unknown;
  try {
    value = search
      ? await searchSource(sourceId, request.sourceKeyword, signal)
      : await getSourceFeed(sourceId, signal);
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    const message = sourceErrors[error.status] ?? (error.status === 504
      ? `小红书${operation}超时，请重试。`
      : `小红书${operation}失败，请稍后重试。`);
    throw new HttpError(error.status, {
      code: error.status === 409 ? "authorization-required" : "source-unavailable",
      message,
    });
  }
  if (!isRecord(value) || value.sourceId !== sourceId || !Array.isArray(value.entries)
    || (search && value.keyword !== request.sourceKeyword)) {
    throw new FeedResponseError("Invalid source Feed response.");
  }
  return {
    source: { id: sourceId, name: "小红书", mode: "connected", authorization: "authorized" },
    entries: value.entries.map(raw => {
      const entry = mapSourceEntry(raw, sourceId);
      if (!entry) throw new FeedResponseError("Invalid source Feed entry.");
      return entry;
    }),
  };
}

export function mapSourceEntry(value: unknown, sourceId: string): (FeedEntryV1 & { sourceId: string }) | undefined {
  if (!isRecord(value) || typeof value.id !== "string" || value.id.length === 0
    || typeof value.title !== "string" || typeof value.url !== "string") {
    return undefined;
  }
  const author = isRecord(value.author) ? value.author : undefined;
  const avatar = imageUrl(author?.avatarUrl);
  const cover = imageUrl(value.cover);
  const likes = isRecord(value.stats) && isLikeCount(value.stats.likes) ? value.stats.likes : undefined;
  return {
    sourceId, id: value.id,
    ...(value.type === "video" || value.type === "note" || value.type === "unknown" ? { type: value.type } : {}),
    title: value.title,
    ...(typeof value.summary === "string" && value.summary.trim() ? { summary: value.summary.trim() } : {}),
    originalUrl: value.url,
    ...(cover ? { coverUrl: cover } : {}),
    ...(typeof author?.name === "string" ? { author: author.name } : {}),
    ...(avatar ? { authorAvatarUrl: avatar } : {}),
    ...(likes === undefined ? {} : { likes }),
    ...(typeof value.publishedAt === "string" && /^\d{4}-\d{2}-\d{2}(T|$)/u.test(value.publishedAt)
      ? { date: value.publishedAt.slice(0, 10) } : {}),
  };
}

function isFeedSnapshot(value: unknown): value is FeedSnapshotV1 {
  if (!isRecord(value) || !isRecord(value.source)) return false;
  const { source, entries } = value;
  return typeof source.id === "string" && source.id.length > 0
    && typeof source.name === "string" && source.name.length > 0
    && (source.mode === "example" || source.mode === "connected")
    && (source.authorization === "not-connected" || source.authorization === "authorized" || source.authorization === "expired")
    && Array.isArray(entries) && entries.every(isFeedEntry);
}

function isFeedEntry(value: unknown): value is FeedEntryV1 {
  if (!isRecord(value)) return false;
  const { id, title, summary, author, authorAvatarUrl, likes, date, topic, exampleCover, originalUrl } = value;
  return typeof id === "string" && id.length > 0 && typeof title === "string" && typeof summary === "string"
    && typeof author === "string" && typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(date)
    && (authorAvatarUrl === undefined || imageUrl(authorAvatarUrl) !== undefined)
    && (likes === undefined || isLikeCount(likes))
    && typeof topic === "string" && (originalUrl === undefined || typeof originalUrl === "string")
    && (exampleCover === undefined || (typeof exampleCover === "number" && Number.isInteger(exampleCover)
      && exampleCover >= 0 && exampleCover < 6));
}

export class FeedResponseError extends Error {}

function imageUrl(value: unknown): string | undefined {
  return typeof value === "string" && /^https?:\/\//iu.test(value) ? value : undefined;
}

function isLikeCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
