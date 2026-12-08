import type { SessionContextFollowEventV1, SessionContextFollowInputV1, SessionContextSnapshotV1, SessionHistoryV1 } from "../../../Discover/shared/http/session.js";
import type { JsonValue } from "../../../Discover/shared/http/shape.js";
import type { SessionApi, SessionEvent, SessionFailure } from "../../shared/session.js";
import { isSessionFailureCode } from "../../shared/session.js";
import { HttpClient, jsonBody, requestFailure, result } from "../../../Discover/shared/http/client.js";
import { Operations, Updates } from "./operations.js";
import { sessionPath } from "./agent.js";

export function createSessionApi(http: HttpClient): SessionApi {
  const follows = new Operations();
  const updates = new Updates<SessionEvent>();
  return {
    getContext: input => result(http.json<SessionContextSnapshotV1>(sessionPath(input.sessionId) + "/context"), sessionFailure),
    getHistory(input) {
      const query = new URLSearchParams({ limit: String(input.limit) });
      if (input.cursor !== undefined && input.cursor !== null) query.set("cursor", JSON.stringify(input.cursor));
      return result(http.json<SessionHistoryV1>(sessionPath(input.sessionId) + "/history?" + query), sessionFailure);
    },
    async startContextFollow(input) {
      const subscriptionId = crypto.randomUUID();
      follows.start(subscriptionId, signal => observe(input, subscriptionId, signal));
      return { type: "ok", value: { subscriptionId } };
    },
    async cancelContextFollow(id) { follows.cancel(id); return { type: "ok", value: null }; },
    onContextEvent: updates.subscribe,
  };

  async function observe(input: SessionContextFollowInputV1, subscriptionId: string, signal: AbortSignal): Promise<void> {
    try {
      for await (const { data: event } of http.events<SessionContextFollowEventV1>("/sessions/context/events", jsonBody(input, "POST", signal))) {
        const sessionId = event.type === "compaction-event" ? event.event.sessionId : event.snapshot.sessionId;
        if (sessionId === input.sessionId) updates.publish({ type: "context-event", subscriptionId, event });
      }
      throw new Error("Session context event stream closed.");
    } catch (error) {
      if (!signal.aborted) updates.publish({ type: "context-follow-error", subscriptionId, failure: sessionFailure(error) });
    }
  }
}

function sessionFailure(error: unknown): SessionFailure {
  const { code, message, details } = requestFailure(error);
  const type = isSessionFailureCode(code) || code === "invalid-output" || code === "host-unavailable"
    ? code : code === "invalid-request" ? "invalid-input" : "internal";
  return { code: type, message, ...(details === undefined ? {} : { details: details as Readonly<Record<string, JsonValue>> }) };
}
