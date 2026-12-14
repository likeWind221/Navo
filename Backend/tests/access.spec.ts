import { expect, it, vi } from "vitest";
import { createXiaohongshuSource } from "../sources/xiaohongshu/index.js";
import { searchXiaohongshu } from "../sources/xiaohongshu/search.js";
import { detailXiaohongshu } from "../sources/xiaohongshu/detail.js";
import { readSessionAccount } from "../sources/xiaohongshu/browser.js";

vi.mock("../sources/xiaohongshu/browser.js", () => ({
  readSessionAccount: vi.fn(), readSessionStatus: async () => "authorized",
  clearSession: vi.fn(), clearSiteData: vi.fn(), schedulePageSleep: vi.fn(),
}));
vi.mock("../sources/xiaohongshu/search.js", () => ({ searchXiaohongshu: vi.fn() }));
vi.mock("../sources/xiaohongshu/detail.js", () => ({ detailXiaohongshu: vi.fn(), moreComments: vi.fn() }));

it("uses search and fetch access parameters only for the same connected account", async () => {
  const source = createXiaohongshuSource();
  const signal = new AbortController().signal;
  const note = { id: "a", title: "note", type: "note" as const, url: "https://example.org/a" };
  const account = vi.mocked(readSessionAccount).mockResolvedValue("A");
  const read = vi.mocked(detailXiaohongshu).mockResolvedValue(note);
  vi.mocked(searchXiaohongshu).mockResolvedValue([{ ...note, url: note.url + "?xsec_token=search" }]);
  await source.search("test", signal);
  read.mockResolvedValueOnce({ ...note, url: note.url + "?xsec_token=updated" });
  const open = () => source.detail("a", undefined, signal);
  expect((await open()).url).toBe(note.url);
  await open();
  account.mockResolvedValue("B");
  await open();
  await source.detail("a", "explicit", signal);
  await open();
  await source.logout?.();
  await open();
  expect(read.mock.calls.map(call => call[1])).toEqual(["search", "updated", undefined, "explicit", "explicit", undefined]);
});
