import { feedPath, parseFeedKeyword, parseFeedSnapshot } from "../../../../shared/http/feed.js";
import type { FeedService } from "../../../feed/index.js";
import { HttpFailure, parseInput, requestSignal, type HttpRouteContext } from "../transport.js";

export function registerFeedRoutes(feed: FeedService, { server, principal, shutdown }: HttpRouteContext): void {
  server.get(`/api/v1${feedPath}/cache`, request => {
    principal(request);
    return parseFeedSnapshot(feed.cached());
  });

  server.post(`/api/v1${feedPath}/search`, async (request, reply) => {
    principal(request);
    const keyword = parseInput(parseFeedKeyword, request.body);
    const result = await feed.search(keyword, requestSignal(reply, shutdown));
    if (result.type === "authorization-required") {
      throw new HttpFailure(403, result.type, "当前内容源需要重新授权。", { retryable: false });
    }
    if (result.type !== "ok") {
      throw new HttpFailure(503, result.type, "内容源查询失败。可以重试或查看本地缓存。", { retryable: true });
    }
    return result.snapshot;
  });
}
