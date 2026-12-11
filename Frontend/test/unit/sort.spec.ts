import { describe, expect, it } from "vitest";
import type { FeedEntryV1 } from "../../src/api/feed.js";
import { sortEntries, sortOptions } from "../../src/discover/sort.js";

function entry(id: string, date: string, author: string): FeedEntryV1 {
  return { id, title: id, summary: "", author, date, topic: "" };
}

const entries: readonly FeedEntryV1[] = [
  entry("b", "2026-01-05", "野原剪辑室"),
  entry("c", "2026-02-10", "阿岚的笔记"),
  entry("a", "2026-01-20", "效率杂货铺"),
];

describe("sortEntries", () => {
  it("最新优先按日期倒序", () => {
    expect(sortEntries(entries, "newest").map(item => item.id)).toEqual(["c", "a", "b"]);
  });

  it("最早优先按日期正序", () => {
    expect(sortEntries(entries, "oldest").map(item => item.id)).toEqual(["b", "a", "c"]);
  });

  it("按作者使用中文排序", () => {
    expect(sortEntries(entries, "author").map(item => item.author)).toEqual(["阿岚的笔记", "效率杂货铺", "野原剪辑室"]);
  });

  it("返回副本，不改动传入的快照", () => {
    const result = sortEntries(entries, "oldest");
    expect(result).not.toBe(entries);
    expect(entries.map(item => item.id)).toEqual(["b", "c", "a"]);
  });

  it("排序选项与 SortKey 一一对应", () => {
    expect(sortOptions.map(option => option.value)).toEqual(["newest", "oldest", "author"]);
  });
});
