import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { SourceError } from "../../sources/contract.js";
import type { Detail, Entry, Sources } from "../../sources/index.js";

export const chatSource = z.enum(["auto", "all", "xiaohongshu", "none"]);
export type ChatSource = z.infer<typeof chatSource>;

export class Candidates {
  private readonly entries = new Map<string, Entry & { summary?: string }>();
  private readonly refs = new Map<string, string>();

  add(entry: Entry) {
    const key = JSON.stringify([entry.sourceId, entry.id]);
    const ref = this.refs.get(key);
    if (ref) return ref;
    const next = "P" + (this.entries.size + 1);
    this.refs.set(key, next);
    this.entries.set(next, entry);
    return next;
  }

  get(ref: string) {
    return this.entries.get(ref);
  }

  find(source: string, id: string) {
    return [...this.entries].filter(([, item]) => item.id === id &&
      (source === "all" || source === item.sourceId));
  }

  enrich(ref: string, detail: Detail) {
    const item = this.entries.get(ref);
    if (!item || detail.sourceId !== item.sourceId || detail.id !== item.id) throw new SourceError("source_unavailable");
    const author = detail.author;
    const title = detail.title.trim() || item.title;
    const body = detail.description?.replace(/\s+/gu, " ").trim();
    const excerpt = body?.startsWith(title) ? body.slice(title.length).trim() : body;
    const entry = {
      ...item,
      title,
      ...(excerpt ? { summary: Array.from(excerpt).slice(0, 140).join("") } : {}),
      type: detail.type === "unknown" ? item.type : detail.type,
      cover: detail.cover || item.cover,
      publishedAt: detail.publishedAt || item.publishedAt,
      author: author ? {
        name: author.name || item.author?.name || "",
        id: author.id || item.author?.id,
        avatarUrl: author.avatarUrl || item.author?.avatarUrl,
      } : item.author,
      stats: { ...item.stats, ...Object.fromEntries(Object.entries(detail.stats ?? {}).filter(([, v]) => v != null)) },
    };
    this.entries.set(ref, entry);
    return entry;
  }
}

export function sourceTools(sources: Sources, scope: Exclude<ChatSource, "none">, signal: AbortSignal, candidates = new Candidates()) {
  const sourceSchema = scope === "auto" ? z.enum(["all", "xiaohongshu"]) : z.enum([scope]);
  const fetchLimit = 10;
  let remaining = fetchLimit;
  let blocked = false;
  const calls = new Set<string>();

  async function run<T>(key: string, work: () => Promise<T>) {
    signal.throwIfAborted();
    if (calls.has(key)) return { error: "duplicate_request" };
    if (blocked) return { error: "source_verification_required" };
    calls.add(key);
    try {
      const result = await work();
      signal.throwIfAborted();
      return result;
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof SourceError && error.code === "source_verification_required") blocked = true;
      return { error: error instanceof SourceError ? error.code : "source_unavailable" };
    }
  }

  const search = createTool({
    id: "search",
    description: "按关键词查找帖子。all 聚合所有已连接来源。保留 id 用于 fetch，ref 用于最终推荐引用。",
    inputSchema: z.object({ source: sourceSchema, keyword: z.string().trim().min(1).max(200) }).strict(),
    execute: async ({ source, keyword }) => run("search:" + keyword, async () => {
      const entries = source === "all" ? await sources.searchAll(keyword, signal)
        : (await sources.search(source, keyword, signal)).entries;
      return entries.map(entry => ({ ...summary(entry), ref: candidates.add(entry) }));
    }),
  });

  async function readDetail(source: z.infer<typeof sourceSchema>, id: string) {
    const matches = candidates.find(source, id);
    if (!matches.length) return { id, error: "unknown_candidate" };
    if (matches.length > 1) return { id, error: "ambiguous_source" };
    const [[ref, item]] = matches;
    const result = await run(JSON.stringify([item.sourceId, id]), async () => {
      const token = new URL(item.url).searchParams.get("xsec_token") ?? undefined;
      remaining--;
      const { entry } = await sources.detail(item.sourceId, id, token, signal);
      const updated = candidates.enrich(ref, entry);
      return { ref, ...summary(updated), description: entry.description, tags: entry.tags, comments: entry.comments?.map(({ author, content, likes }) => ({ author, content, likes })) };
    });
    return "error" in result ? { id, sourceId: item.sourceId, error: result.error } : result;
  }

  const fetch = createTool({
    id: "fetch",
    description: `每轮合计最多读取 ${fetchLimit} 篇，达到本地上限后请根据已有结果回答，不再调用 fetch。将本轮 search 中值得阅读的帖子 id 合并到 ids 数组，一次批量读取。单篇也传数组。all 自动定位来源。遇到安全验证请停止检索。`,
    inputSchema: z.object({ source: sourceSchema, ids: z.array(z.string().trim().min(1).max(256)).min(1) }).strict(),
    execute: async ({ source, ids }) => {
      const results = [];
      for (const id of new Set(ids)) {
        signal.throwIfAborted();
        if (remaining === 0 && !blocked) {
          results.push({ id, error: "fetch_budget_exhausted", message: "已达到本轮本地详情上限，此项及后续未读取，请勿重试。" });
          break;
        }
        results.push(await readDetail(source, id));
        if (blocked) break;
      }
      return results;
    },
  });

  return { search, fetch };
}

function summary(entry: Entry) {
  const url = new URL(entry.url);
  return {
    sourceId: entry.sourceId, id: entry.id, title: entry.title, type: entry.type,
    url: url.origin + url.pathname, author: entry.author?.name, stats: entry.stats, publishedAt: entry.publishedAt,
  };
}
