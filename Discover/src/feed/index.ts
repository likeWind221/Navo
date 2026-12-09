import { parseFeedSnapshot, type FeedEntryV1, type FeedSnapshotV1, type FeedSourceV1 } from "../../shared/http/feed.js";

export interface ContentSourceConnector {
  readonly source: () => FeedSourceV1;
  readonly search: (keyword: string, signal: AbortSignal) => Promise<readonly FeedEntryV1[]>;
}

export type FeedSearch =
  | { readonly type: "ok"; readonly snapshot: FeedSnapshotV1 }
  | { readonly type: "authorization-required" }
  | { readonly type: "source-unavailable" };

export class FeedService {
  private readonly entries = new Map<string, FeedEntryV1>();

  constructor(private readonly connector: ContentSourceConnector, seed: readonly FeedEntryV1[] = []) {
    for (const entry of seed) this.entries.set(entry.id, entry);
  }

  cached(): FeedSnapshotV1 {
    return { source: this.connector.source(), entries: [...this.entries.values()] };
  }

  async search(keyword: string, signal: AbortSignal): Promise<FeedSearch> {
    signal.throwIfAborted();
    const source = this.connector.source();
    if (source.mode === "connected" && source.authorization !== "authorized") {
      return { type: "authorization-required" };
    }

    let found: readonly FeedEntryV1[];
    try {
      const attempt = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
      const entries = await this.connector.search(keyword, attempt);
      attempt.throwIfAborted();
      found = parseFeedSnapshot({ source, entries }).entries;
    } catch {
      signal.throwIfAborted();
      return { type: "source-unavailable" };
    }

    const unique = new Map<string, FeedEntryV1>();
    for (const entry of found) {
      if (!unique.has(entry.id)) unique.set(entry.id, entry);
    }
    for (const [id, entry] of unique) this.entries.set(id, entry);
    return { type: "ok", snapshot: { source, entries: [...unique.values()] } };
  }
}
