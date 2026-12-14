import type { SourceComment, SourceDetail, SourceEntry, SourceStats } from "../contract.js";

type JsonObject = Record<string, unknown>;

const earliestNoteSeconds = Date.UTC(2013, 5, 1) / 1000;

export type BlockedPage = "login" | "verification";
export type SearchPayload =
  | { readonly kind: "ok"; readonly items: readonly unknown[] }
  | { readonly kind: "empty" }
  | { readonly kind: "error"; readonly message: string };

export function mapFeeds(values: readonly unknown[]): SourceEntry[] {
  const entries: SourceEntry[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const entry = mapFeed(value);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(entry);
  }
  return entries;
}

export function mapFeed(value: unknown): SourceEntry | undefined {
  const feed = record(value);
  if (!feed) return undefined;
  const modelType = text(feed.modelType) ?? text(feed.model_type);
  if (modelType !== undefined && modelType !== "note") return undefined;
  const card = record(feed.noteCard) ?? record(feed.note_card);
  if (!card) return undefined;
  const id = text(feed.id) ?? text(card.noteId) ?? text(card.note_id);
  if (!id) return undefined;
  const token = text(feed.xsecToken) ?? text(feed.xsec_token)
    ?? text(card.xsecToken) ?? text(card.xsec_token);
  const title = text(card.displayTitle) ?? text(card.display_title) ?? text(card.title) ?? "";
  const type = noteType(text(card.type));
  const author = mapAuthor(card.user);
  const cover = mapCover(card.cover);
  const stats = mapStats(card.interactInfo ?? card.interact_info);
  const publishedAt = firstIso(card.time, card.publishTime, card.publish_time)
    ?? notePublishTime(id)
    ?? firstIso(card.lastUpdateTime, card.last_update_time);

  return {
    id,
    title,
    type,
    url: noteUrl(id, token),
    ...(author ? { author } : {}),
    ...(cover ? { cover } : {}),
    ...(stats ? { stats } : {}),
    ...(publishedAt ? { publishedAt } : {}),
  };
}

export function mapDetail(value: unknown, id: string): SourceDetail | undefined {
  const note = record(value);
  if (!note) return undefined;
  const noteId = text(note.noteId) ?? text(note.note_id) ?? id;
  const images = mapImages(note.imageList ?? note.image_list);
  const author = mapAuthor(note.user);
  const cover = mapCover(note.cover) ?? images[0];
  const description = text(note.desc);
  const tags = mapTags(note.tagList ?? note.tag_list);
  const stats = mapStats(note.interactInfo ?? note.interact_info);
  const publishedAt = firstIso(note.time, note.publishTime, note.publish_time)
    ?? notePublishTime(noteId);
  const ipLocation = text(note.ipLocation) ?? text(note.ip_location);

  return {
    id: noteId,
    ...(note.type === "video" ? videoFields(note.video, note.videoPlayInfo, note.playerUrl) : {}),
    title: text(note.title) ?? "",
    type: noteType(text(note.type)),
    url: noteUrl(noteId, text(note.xsecToken) ?? text(note.xsec_token)),
    ...(author ? { author } : {}),
    ...(cover ? { cover } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(description ? { description } : {}),
    ...(images.length > 0 ? { images } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(stats ? { stats } : {}),
    ...(ipLocation ? { ipLocation } : {}),
  };
}

export function notePublishTime(id: string): string | undefined {
  if (!/^[0-9a-f]{24}$/i.test(id)) return undefined;
  const seconds = Number.parseInt(id.slice(0, 8), 16);
  if (seconds < earliestNoteSeconds || seconds > Date.now() / 1000 + 86_400) return undefined;
  return new Date(seconds * 1000).toISOString();
}

export function noteUrl(id: string, token?: string): string {
  const base = `https://www.xiaohongshu.com/explore/${encodeURIComponent(id)}`;
  return token
    ? `${base}?xsec_token=${encodeURIComponent(token)}&xsec_source=pc_search`
    : base;
}

export function classifyBlockedPath(path: string): BlockedPage | undefined {
  if (path === "/website-login/error" || path.startsWith("/website-login/error/")) {
    return "verification";
  }
  if (path === "/website-login/captcha" || path.startsWith("/website-login/captcha/")) {
    return "verification";
  }
  if (path === "/website-login" || path.startsWith("/website-login/")) {
    return "login";
  }
  return undefined;
}

export function parseSearchResponse(body: unknown): SearchPayload {
  try {
    const parsed = typeof body === "string" ? JSON.parse(body) : body;
    const response = record(parsed);
    if (!response) return failure("搜索响应不是对象");
    if (response.code !== 0 || response.success !== true) {
      return failure(`搜索接口返回失败（code=${String(response.code)}）`);
    }
    const data = record(response.data);
    if (!data) return failure("搜索响应缺少 data");
    const items = data.items;
    if (Array.isArray(items) && items.length > 0) return { kind: "ok", items };
    const hasMore = data.has_more ?? data.hasMore;
    if (hasMore === false) return { kind: "empty" };
    return failure("搜索响应未确认结果为空");
  } catch (error) {
    return failure(error instanceof Error ? error.message : "搜索响应无法解析");
  }
}

function noteType(value: string | undefined): SourceEntry["type"] {
  if (value === "video") return "video";
  if (value === "normal") return "note";
  return "unknown";
}

function mapAuthor(value: unknown): SourceEntry["author"] | undefined {
  const user = record(value);
  if (!user) return undefined;
  const name = text(user.nickname) ?? text(user.nickName) ?? text(user.nick_name);
  if (!name) return undefined;
  const id = text(user.userId) ?? text(user.user_id);
  const avatar = text(user.avatar) ?? text(user.avatarUrl) ?? text(user.avatar_url)
    ?? text(user.image) ?? text(user.images);
  const avatarUrl = avatar?.startsWith("//") ? `https:${avatar}` : avatar;
  return { name, ...(id ? { id } : {}), ...(avatarUrl ? { avatarUrl } : {}) };
}

function mapStats(value: unknown): SourceStats | undefined {
  const interact = record(value);
  if (!interact) return undefined;
  const likes = parseCount(interact.likedCount ?? interact.liked_count ?? interact.niceCount);
  const collections = parseCount(interact.collectedCount ?? interact.collected_count);
  const comments = parseCount(interact.commentCount ?? interact.comment_count);
  const shares = parseCount(interact.shareCount ?? interact.share_count ?? interact.sharedCount);
  const stats: SourceStats = {
    ...(likes !== undefined ? { likes } : {}),
    ...(collections !== undefined ? { collections } : {}),
    ...(comments !== undefined ? { comments } : {}),
    ...(shares !== undefined ? { shares } : {}),
  };
  return Object.keys(stats).length > 0 ? stats : undefined;
}

function mapTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const tags: string[] = [];
  for (const item of value) {
    const tag = record(item);
    const name = tag ? text(tag.name) : undefined;
    if (name && !tags.includes(name)) tags.push(name);
  }
  return tags;
}

function mapImages(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const images: string[] = [];
  for (const item of value) {
    const url = imageUrl(item);
    if (url && !images.includes(url)) images.push(url);
  }
  return images;
}

function mapCover(value: unknown): string | undefined {
  return imageUrl(value);
}

function imageUrl(value: unknown): string | undefined {
  const image = record(value);
  if (!image) return undefined;
  const direct = text(image.urlDefault) ?? text(image.url_default) ?? text(image.url);
  if (direct) return direct;
  const list = Array.isArray(image.infoList)
    ? image.infoList
    : Array.isArray(image.info_list) ? image.info_list : [];
  for (const item of list) {
    const info = record(item);
    const url = info
      ? text(info.url) ?? text(info.urlDefault) ?? text(info.url_default)
      : undefined;
    if (url) return url;
  }
  return undefined;
}

export function parseCount(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const raw = text(value);
  if (!raw) return undefined;
  const match = raw.match(/^(\d+(?:\.\d+)?)\s*(万|w|千|k)?\+?$/i);
  if (!match) return undefined;
  const numeric = Number.parseFloat(match[1]);
  if (!Number.isFinite(numeric)) return undefined;
  const unit = match[2]?.toLowerCase();
  if (unit === "万" || unit === "w") return Math.round(numeric * 10_000);
  if (unit === "千" || unit === "k") return Math.round(numeric * 1_000);
  return Math.round(numeric);
}

function firstIso(...values: readonly unknown[]): string | undefined {
  for (const value of values) {
    const iso = toIso(value);
    if (iso) return iso;
  }
  return undefined;
}

function toIso(value: unknown): string | undefined {
  const numeric = typeof value === "number"
    ? value
    : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : undefined;
  if (numeric !== undefined && Number.isFinite(numeric) && numeric > 0) {
    const date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  if (typeof value === "string" && value.trim()) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
  }
  return undefined;
}

function record(value: unknown): JsonObject | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonObject
    : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function failure(message: string): SearchPayload {
  return { kind: "error", message };
}

function mediaUrl(value: unknown): string | undefined {
  const url = text(value);
  if (!url) return;
  const normalized = url.startsWith("//") ? "https:" + url : url;
  if (!URL.canParse(normalized) || !/^https?:\/\//i.test(normalized)) return;
  return normalized;
}

function videoFields(value: unknown, playInfo: unknown, playerUrl: unknown) {
  const video = record(value);
  const media = record(video?.media);
  let alternate = video?.mediaV2;
  if (typeof alternate === "string") {
    try { alternate = JSON.parse(alternate); } catch { alternate = undefined; }
  }
  const streams = [media, record(alternate), record(playInfo)].map(item => record(item?.stream));
  const tracks = streams.flatMap(stream => Object.entries(stream ?? {}).flatMap(([group, list]) => {
    if (!Array.isArray(list)) return [];
    return list.flatMap(raw => {
      const track = record(raw);
      if (!track) return [];
      const codec = String(track.videoCodec ?? track.video_codec ?? group).toLowerCase();
      const rank = /h\.?264|avc|^ef4$/.test(codec) ? 0 : /av1|av01/.test(codec) ? 1 : /h\.?265|hevc|^ef5$/.test(codec) ? 2 : 3;
      return [{ track, rank }];
    });
  }));
  tracks.sort((a, b) => a.rank - b.rank);
  for (const { track } of tracks) {
    const backups = track?.backupUrls ?? track?.backup_urls;
    const videoUrl = [track?.masterUrl, track?.master_url, ...(Array.isArray(backups) ? backups : [])]
      .map(mediaUrl).find(Boolean);
    if (!videoUrl) continue;
    const width = track?.width;
    const height = track?.height;
    const duration = record(media?.video)?.duration;
    return {
      videoUrl,
      ...(typeof width === "number" && width > 0 ? { videoWidth: width } : {}),
      ...(typeof height === "number" && height > 0 ? { videoHeight: height } : {}),
      ...(typeof duration === "number" && duration > 0 ? { videoDuration: duration } : {}),
    };
  }
  const videoUrl = mediaUrl(playerUrl);
  return videoUrl ? { videoUrl } : {};
}

export function mapComments(values: unknown[], nested = false): SourceComment[] {
  return values.flatMap(value => {
    const item = record(value);
    const content = text(item?.content);
    if (!item || !content) return [];
    const user = record(item.user_info ?? item.userInfo);
    const id = text(item.id);
    const author = text(user?.nickname) ?? text(item.author);
    const authorId = text(user?.user_id ?? user?.userId) ?? text(item.authorId);
    const avatarUrl = [user?.image, user?.avatar, user?.avatar_url, user?.avatarUrl, item.avatarUrl]
      .map(mediaUrl).find(Boolean);
    const children = item.sub_comments ?? item.subComments ?? item.replies;
    const replies = !nested && Array.isArray(children) ? mapComments(children, true) : [];
    const replyCount = parseCount(item.sub_comment_count ?? item.subCommentCount ?? item.replyCount);
    const likes = parseCount(item.like_count ?? item.likeCount ?? item.likes);
    const publishedAt = firstIso(item.create_time, item.createTime, item.publishedAt);
    const ipLocation = text(item.ip_location ?? item.ipLocation);
    return [{
      content,
      ...(replies.length ? { replies } : {}),
      ...(replyCount !== undefined ? { replyCount } : {}),
      ...(id ? { id } : {}),
      ...(author ? { author } : {}),
      ...(authorId ? { authorId } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
      ...(publishedAt ? { publishedAt } : {}),
      ...(ipLocation ? { ipLocation } : {}),
      ...(likes !== undefined ? { likes } : {}),
    }];
  });
}
