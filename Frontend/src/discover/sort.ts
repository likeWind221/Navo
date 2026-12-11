import type { FeedEntryV1 } from "../api/feed.js";

export const sortOptions = [
  { value: "newest", label: "最新优先" },
  { value: "oldest", label: "最早优先" },
  { value: "author", label: "按作者" },
] as const;

export type SortKey = (typeof sortOptions)[number]["value"];

export function sortEntries(entries: readonly FeedEntryV1[], key: SortKey): readonly FeedEntryV1[] {
  const sorted = [...entries];
  if (key === "author") {
    return sorted.sort((left, right) => (left.author ?? "").localeCompare(right.author ?? "", "zh-CN"));
  }
  const direction = key === "newest" ? -1 : 1;
  return sorted.sort((left, right) => (left.date ?? "").localeCompare(right.date ?? "") * direction);
}
