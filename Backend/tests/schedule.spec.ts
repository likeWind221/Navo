import { afterEach, expect, it, vi } from "vitest";
import { Schedule } from "../sources/schedule.js";

afterEach(() => { vi.restoreAllMocks(); });

it("samples positive-only jitter once per completed read and backs off per source", () => {
  vi.spyOn(Date, "now").mockReturnValue(1000);
  const random = vi.spyOn(Math, "random").mockReturnValue(0.999);
  const schedule = new Schedule({ intervalMs: 3000, detailIntervalMs: 1500, jitterMs: 300 });
  schedule.finish("a", "detail", "ok", 0);
  expect(schedule.remaining("a", "detail")).toBe(1800);
  expect(schedule.remaining("a", "feed")).toBe(3300);
  expect(random).toHaveBeenCalledTimes(1);
  expect(schedule.remaining("b", "feed")).toBe(0);
  random.mockReturnValue(0);
  schedule.finish("a", "detail", "source_timeout", 0);
  expect(schedule.remaining("a", "detail")).toBe(3000);
  schedule.finish("a", "detail", "source_unavailable", 0);
  expect(schedule.remaining("a", "detail")).toBe(6000);
  schedule.finish("a", "detail", "source_timeout", 0);
  expect(() => schedule.remaining("a", "detail")).toThrow("source_unavailable");
  vi.mocked(Date.now).mockReturnValue(61000);
  expect(schedule.remaining("a", "detail")).toBe(0);
  schedule.finish("a", "detail", "ok", 0);
  expect(schedule.remaining("a", "detail")).toBe(1500);
});

it("keeps Retry-After even after disconnect", () => {
  const schedule = new Schedule({});
  schedule.finish("a", "search", "ok", Date.now() + 90000);
  schedule.disconnect("a");
  expect(() => schedule.remaining("a", "feed")).toThrow("source_unavailable");
});
