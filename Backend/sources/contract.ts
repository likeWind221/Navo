export type SourceStatus = "not-connected" | "authorized" | "expired";
export type SourceCapability = "feed" | "search" | "detail" | "login";
export type SourceErrorCode =
  | "source_login_required"
  | "source_verification_required"
  | "source_unavailable"
  | "source_timeout";

export interface SourceDescriptor {
  readonly id: string;
  readonly name: string;
  readonly capabilities: readonly SourceCapability[];
  readonly status: SourceStatus;
}

export interface SourceEntry {
  readonly id: string;
  readonly title: string;
  readonly type: "note" | "video" | "unknown";
  readonly url: string;
  readonly author?: { readonly id?: string; readonly name: string };
  readonly cover?: string;
  readonly publishedAt?: string;
}

export interface SourceStats {
  readonly likes?: number;
  readonly collections?: number;
  readonly comments?: number;
  readonly shares?: number;
}

export interface SourceComment {
  readonly author?: string;
  readonly content: string;
  readonly likes?: number;
}

export interface SourceDetail extends SourceEntry {
  readonly description?: string;
  readonly images?: readonly string[];
  readonly tags?: readonly string[];
  readonly stats?: SourceStats;
  readonly ipLocation?: string;
  readonly comments?: readonly SourceComment[];
}

export interface Source {
  readonly id: string;
  describe(): Promise<SourceDescriptor>;
  feed(signal: AbortSignal): Promise<readonly SourceEntry[]>;
  search(keyword: string, signal: AbortSignal): Promise<readonly SourceEntry[]>;
  detail(id: string, token: string | undefined, signal: AbortSignal): Promise<SourceDetail>;
  close?(): Promise<void>;
}

export class SourceError extends Error {
  constructor(readonly code: SourceErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = "SourceError";
  }
}
