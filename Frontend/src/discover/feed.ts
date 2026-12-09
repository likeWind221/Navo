import { useEffect, useState } from "react";
import { HttpClient, HttpError, jsonBody, requestFailure } from "../../../Discover/shared/http/client.js";
import { ValidationError } from "../../../Discover/shared/http/errors.js";
import { feedPath, parseFeedSnapshot, type FeedSnapshotV1 } from "../../../Discover/shared/http/feed.js";

export type FeedRequest = { readonly keyword: string } | { readonly cache: true };

type FeedState =
  | { readonly type: "loading" }
  | { readonly type: "ready"; readonly snapshot: FeedSnapshotV1 }
  | { readonly type: "failed"; readonly message: string; readonly retryable: boolean };

const http = new HttpClient();
const loading = { type: "loading" } as const;

export function useFeed(request: FeedRequest | null): FeedState {
  const [completed, setCompleted] = useState<{ request: FeedRequest; state: FeedState }>();

  useEffect(() => {
    if (request === null) return;
    const controller = new AbortController();
    const { signal } = controller;
    void loadFeed(request, signal).then(state => {
      if (!signal.aborted) setCompleted({ request, state });
    });
    return () => controller.abort();
  }, [request]);

  return completed?.request === request ? completed.state : loading;
}

async function loadFeed(request: FeedRequest, signal: AbortSignal): Promise<FeedState> {
  try {
    const response = "cache" in request
      ? await http.json<unknown>(`${feedPath}/cache`, { signal })
      : await http.json<unknown>(`${feedPath}/search`, jsonBody({ keyword: request.keyword }, "POST", signal));
    return { type: "ready", snapshot: parseFeedSnapshot(response) };
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return { type: "failed", message: "Host 返回了无效的 Discover 内容。", retryable: true };
    }
    const failure = requestFailure(error);
    const message = error instanceof HttpError && failure.code !== "source-unavailable" && failure.code !== "authorization-required"
      ? "无法读取 Discover 内容。" : failure.message;
    return { type: "failed", message, retryable: failure.details?.retryable !== false };
  }
}
