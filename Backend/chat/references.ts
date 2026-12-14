import { z } from "zod";
import { alias, type Candidates } from "../mastra/tools/sources.js";
import type { Entry } from "../sources/index.js";

export const postSchema = z.object({
  type: z.literal("post"),
  version: z.literal(1),
  ref: alias.optional(),
  display: z.enum(["card", "inline"]).optional(),
  capturedAt: z.iso.datetime(),
  entry: z.object({
    sourceId: z.string().min(1),
    id: z.string().min(1),
    title: z.string(),
    summary: z.string().optional(),
    type: z.enum(["note", "video", "unknown"]),
    url: z.httpUrl(),
    cover: z.string().optional(),
    publishedAt: z.string().optional(),
    author: z.object({ name: z.string(), id: z.string().optional(), avatarUrl: z.string().optional() }).optional(),
    stats: z.object({
      likes: z.number().optional(), collections: z.number().optional(),
      comments: z.number().optional(), shares: z.number().optional(),
    }).optional(),
  }),
});

type ReplyPart = z.infer<typeof postSchema> | { type: "text"; text: string };
const prefixes = ["[[post:", "[[ref:"];

export function references(candidates: Candidates) {
  let pending = "";

  function read(delta: string, end = false) {
    const result: ReplyPart[] = [];
    let text = pending + delta;
    pending = "";
    while (text) {
      const marker = /\[\[(post|ref):/.exec(text);
      if (!marker) {
        for (let n = Math.min(text.length, 6); n > 0; n--) {
          if (!prefixes.some(prefix => prefix.startsWith(text.slice(-n)))) continue;
          pending = text.slice(-n);
          text = text.slice(0, -n);
          break;
        }
        if (text) result.push({ type: "text", text });
        break;
      }
      const { index: start, 0: prefix } = marker;
      if (start) result.push({ type: "text", text: text.slice(0, start) });
      text = text.slice(start + prefix.length);
      const match = /^([^\[\]\r\n]{0,32})\]\]/.exec(text);
      if (match) {
        const entry = candidates.get(match[1]);
        if (entry) {
          const post = snapshot(entry, match[1]);
          if (post.success) result.push(marker[1] === "ref" ? { ...post.data, display: "inline" } : post.data);
        }
        text = text.slice(match[0].length);
      } else if (/^[^\[\]\r\n]{0,32}\]?$/.test(text)) {
        pending = prefix + text;
        break;
      }
    }
    if (end) {
      if (pending && !/^\[\[[pr]/.test(pending)) result.push({ type: "text", text: pending });
      pending = "";
    }
    return result;
  }

  return read;
}

export function snapshot(entry: Entry, ref: string) {
  const url = new URL(entry.url);
  return postSchema.safeParse({
    type: "post", version: 1, ref, capturedAt: new Date().toISOString(),
    entry: {
      ...entry, url: url.origin + url.pathname, cover: media(entry.cover),
      author: entry.author && { ...entry.author, avatarUrl: media(entry.author.avatarUrl) },
    },
  });
}

function media(value?: string) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
  if (url.searchParams.has("xsec_token")) url.searchParams.delete("xsec_token");
  url.hash = "";
  return url.href;
}
