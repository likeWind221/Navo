import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { withSourceCall } from "../../sources/access.js";
import { SourceError } from "../../sources/contract.js";
import type { Detail, Entry, Sources } from "../../sources/index.js";

export const chatSource = z.enum(["auto", "all", "xiaohongshu", "none"]);
export type ChatSource = z.infer<typeof chatSource>;

export const alias = z.string().regex(/^P[1-9]\d{0,14}$/);
type Candidate = Entry & { summary?: string };

export class Candidates {
  private next = 1;
  readonly previous = new Map<string, () => Promise<Pick<Detail, "description" | "comments" | "tags"> | undefined>>();
  readonly changed = new Set<string>();
  private readonly entries = new Map<string, Candidate>();
  private readonly refs = new Map<string, string>();

  restore(ref: string, entry: Candidate) {
    if (!alias.safeParse(ref).success) throw new Error("Invalid stored reference");
    const key = JSON.stringify([entry.sourceId, entry.id]);
    const current = this.entries.get(ref);
    if ((current && (current.id !== entry.id || current.sourceId !== entry.sourceId))
      || (this.refs.has(key) && this.refs.get(key) !== ref)) throw new Error("Conflicting stored reference");
    this.next = Math.max(this.next, Number(ref.slice(1)) + 1);
    this.refs.set(key, ref);
    this.entries.set(ref, entry);
  }

  add(entry: Candidate) {
    const ref = this.refs.get(JSON.stringify([entry.sourceId, entry.id])) ?? "P" + this.next;
    const existing = this.entries.get(ref);
    this.restore(ref, existing ? { ...existing, url: entry.url, cover: entry.cover || existing.cover } : entry);
    this.changed.add(ref);
    return ref;
  }

  get(ref: string) {
    return this.entries.get(ref);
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
    this.changed.add(ref);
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
    description: "按关键词查找帖子。all 聚合所有已连接来源。用返回的 ref 阅读或展示帖子，同一会话内编号固定。",
    inputSchema: z.object({ source: sourceSchema, keyword: z.string().trim().min(1).max(200) }).strict(),
    execute: async ({ source, keyword }) => withSourceCall(() => run("search:" + keyword, async () => {
      const entries = source === "all" ? await sources.searchAll(keyword, signal)
        : (await sources.search(source, keyword, signal)).entries;
      return entries.map(entry => ({ ...summary(entry), ref: candidates.add(entry) }));
    })),
  });

  async function readDetail(ref: string, refresh: boolean) {
    const item = candidates.get(ref);
    if (!item) return { ref, error: "unknown_candidate" };
    if (scope !== "all" && scope !== "auto" && item.sourceId !== scope) return { ref, error: "source_not_allowed" };
    const { id } = item;
    const result = await run(JSON.stringify([item.sourceId, id]), async () => {
      remaining--;
      if (!refresh) {
        const previous = await candidates.previous.get(ref)?.();
        if (previous) return { ref, ...summary(item), ...previous, historical: true };
      }
      signal.throwIfAborted();
      const token = new URL(item.url).searchParams.get("xsec_token") ?? undefined;
      const { entry } = await sources.detail(item.sourceId, id, token, signal, undefined, refresh);
      const updated = candidates.enrich(ref, entry);
      return { ref, ...summary(updated), description: entry.description, tags: entry.tags, comments: entry.comments?.map(({ author, content, likes }) => ({ author, content, likes })) };
    });
    return "error" in result ? { ref, sourceId: item.sourceId, error: result.error } : result;
  }

  const fetch = createTool({
    id: "fetch",
    description: `每轮合计最多读取 ${fetchLimit} 篇，达到本地上限后请根据已有结果回答，不再调用 fetch。将会话中需要读取的 ref 合并到 refs 数组，如 ["P1","P3"]。优先复用已保存的工具结果，historical 表示历史内容。仅用户要求最新数据时设 refresh 为 true。遇到安全验证请停止检索。`,
    inputSchema: z.object({ refs: z.array(alias).min(1).max(100), refresh: z.boolean().optional() }).strict(),
    execute: async ({ refs, refresh = false }) => withSourceCall(async () => {
      const results = [];
      for (const ref of new Set(refs)) {
        signal.throwIfAborted();
        if (remaining === 0 && !blocked) {
          results.push({ ref, error: "fetch_budget_exhausted", message: "已达到本轮本地详情上限，此项及后续未读取，请勿重试。" });
          break;
        }
        results.push(await readDetail(ref, refresh));
        if (blocked) break;
      }
      return results;
    }),
  });

  return { search, fetch };
}

function summary(entry: Entry) {
  return {
    sourceId: entry.sourceId, title: entry.title, type: entry.type,
    author: entry.author?.name, stats: entry.stats, publishedAt: entry.publishedAt,
  };
}
