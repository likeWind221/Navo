import { ValidationError } from "./errors.js";
import { exactKeys, isRecord, requireRecord } from "./validation.js";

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
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly author: string;
  readonly date: string;
  readonly topic: string;
  readonly exampleCover?: number;
  readonly originalUrl?: string;
}

export const feedPath = "/feed";
export const feedKeywordLimit = 200;

export function parseFeedKeyword(value: unknown): string {
  const input = requireRecord(value, "Feed search");
  if (!exactKeys(input, ["keyword"]) || typeof input.keyword !== "string" || input.keyword.length > feedKeywordLimit) {
    throw new ValidationError("invalid-input", "Expected a Feed keyword of at most 200 characters.");
  }
  return input.keyword.trim();
}

export function parseFeedSnapshot(value: unknown): FeedSnapshotV1 {
  if (!isFeedSnapshot(value)) throw new ValidationError("invalid-output", "Invalid Feed response.");
  return value;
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
  const { id, title, summary, author, date, topic, exampleCover, originalUrl } = value;
  return typeof id === "string" && id.length > 0 && typeof title === "string" && typeof summary === "string"
    && typeof author === "string" && typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(date)
    && typeof topic === "string" && (originalUrl === undefined || typeof originalUrl === "string")
    && (exampleCover === undefined || (typeof exampleCover === "number" && Number.isInteger(exampleCover)
      && exampleCover >= 0 && exampleCover < 6));
}
