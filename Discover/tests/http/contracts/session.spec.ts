import { describe, expect, it } from "vitest";

import {
  sessionContextFollowContract,
  sessionContextContract,
  sessionHistoryContract,
} from "../../../shared/http/session.js";
import type { SessionContextSnapshotV1 } from "../../../shared/http/session.js";
import { ValidationError } from "../../../shared/http/errors.js";

const snapshot: SessionContextSnapshotV1 = {
  sessionId: "session-1",
  eventSequence: 3,
  surfaceGeneration: 0,
  measuredAt: "2026-10-18T00:00:00.000Z",
  measurement: { usedTokens: 100, estimatedRequestTokens: 120, basis: "estimate" },
  budget: {
    kind: "enabled",
    contextWindow: 8_192,
    reservedOutputTokens: 1_024,
    thresholdTokens: 6_000,
    retainTokens: 512,
    exceeded: false,
  },
};

describe("F12.6 Session HTTP contract", () => {
  it("uses versioned method names", () => {
  });

  it("strictly validates unary inputs", () => {
    expect(sessionContextContract.parseInput({ sessionId: "session-1" }))
      .toEqual({ sessionId: "session-1" });
    expect(sessionContextFollowContract.parseInput({ sessionId: "session-1" }))
      .toEqual({ sessionId: "session-1" });
    expect(sessionHistoryContract.parseInput({
      sessionId: "session-1", limit: 50, cursor: { surfaceGeneration: 2, offset: 7 },
    })).toEqual({
      sessionId: "session-1", limit: 50, cursor: { surfaceGeneration: 2, offset: 7 },
    });
    expect(sessionHistoryContract.parseInput({ sessionId: "session-1", limit: 1 }))
      .toEqual({ sessionId: "session-1", limit: 1 });

    for (const invalid of [
      {}, { sessionId: "" }, { sessionId: "s", extra: true },
      { sessionId: "x".repeat(129) },
    ]) {
      expect(() => sessionContextContract.parseInput(invalid)).toThrow(ValidationError);
    }
    for (const limit of [0, 51, 1.5, "2", null]) {
      expect(() => sessionHistoryContract.parseInput({ sessionId: "s", limit })).toThrow(ValidationError);
    }
    expect(() => sessionHistoryContract.parseInput({
      sessionId: "s", limit: 2, cursor: { surfaceGeneration: -1, offset: 0 },
    })).toThrow(ValidationError);
    expect(() => sessionHistoryContract.parseInput({
      sessionId: "s", limit: 2, cursor: { surfaceGeneration: 0, offset: 0, extra: 1 },
    })).toThrow(ValidationError);
  });

  it("strictly validates context snapshots", () => {
    expect(sessionContextContract.parseOutput(snapshot)).toEqual(snapshot);
    expect(sessionContextContract.parseOutput({
      ...snapshot,
      budget: {
        kind: "enabled", contextWindow: undefined,
        reservedOutputTokens: 1, thresholdTokens: 2, retainTokens: 0, exceeded: true,
      },
    })).toMatchObject({ budget: { kind: "enabled", exceeded: true } });
    expect(sessionContextContract.parseOutput({
      ...snapshot,
      budget: { kind: "disabled", reason: "missing-capacity" },
    })).toMatchObject({ budget: { kind: "disabled", reason: "missing-capacity" } });

    expect(() => sessionContextContract.parseOutput({ ...snapshot, extra: 1 })).toThrow(ValidationError);
    expect(() => sessionContextContract.parseOutput({
      ...snapshot, measurement: { ...snapshot.measurement, basis: "exact" },
    })).toThrow(ValidationError);
    expect(() => sessionContextContract.parseOutput({ ...snapshot, measuredAt: "yesterday" }))
      .toThrow(ValidationError);
    expect(() => sessionContextContract.parseOutput({
      ...snapshot, budget: { kind: "disabled", reason: "other" },
    })).toThrow(ValidationError);
  });

  it("strictly validates follow frames and compaction projections", () => {
    expect(sessionContextFollowContract.parseOutput({ type: "snapshot", snapshot }))
      .toEqual({ type: "snapshot", snapshot });
    expect(sessionContextFollowContract.parseOutput({ type: "context-updated", snapshot }))
      .toEqual({ type: "context-updated", snapshot });
    expect(sessionContextFollowContract.parseOutput({
      type: "compaction-event",
      event: {
        kind: "started", sessionId: "session-1", sequence: 4,
        timestamp: "2026-10-18T00:00:00.000Z", compactionId: "c1",
        trigger: "manual", coveredStart: 1, coveredEnd: 2,
      },
    })).toMatchObject({ event: { kind: "started", trigger: "manual" } });
    expect(sessionContextFollowContract.parseOutput({
      type: "compaction-event",
      event: {
        kind: "checkpoint", sessionId: "session-1", sequence: 5,
        timestamp: "2026-10-18T00:00:00.000Z", compactionId: "c1",
        coveredStart: 1, coveredEnd: 2, summaryVersion: 1, surfaceGeneration: 1,
      },
    })).toMatchObject({ event: { kind: "checkpoint", surfaceGeneration: 1 } });
    expect(sessionContextFollowContract.parseOutput({
      type: "compaction-event",
      event: {
        kind: "ended", sessionId: "session-1", sequence: 6,
        timestamp: "2026-10-18T00:00:00.000Z", compactionId: "c1",
        status: "completed", beforeTokens: 10, afterTokens: 5,
        provider: "mock", model: "test",
      },
    })).toMatchObject({ event: { kind: "ended", status: "completed" } });

    expect(() => sessionContextFollowContract.parseOutput({ type: "snapshot" })).toThrow(ValidationError);
    expect(() => sessionContextFollowContract.parseOutput({ type: "other", snapshot }))
      .toThrow(ValidationError);
    expect(() => sessionContextFollowContract.parseOutput({
      type: "compaction-event",
      event: {
        kind: "checkpoint", sessionId: "session-1", sequence: 5,
        timestamp: "2026-10-18T00:00:00.000Z", compactionId: "c1",
        coveredStart: 1, coveredEnd: 2, summaryVersion: 2, surfaceGeneration: 1,
      },
    })).toThrow(ValidationError);
    expect(() => sessionContextFollowContract.parseOutput({
      type: "compaction-event",
      event: {
        kind: "ended", sessionId: "session-1", sequence: 6,
        timestamp: "2026-10-18T00:00:00.000Z", compactionId: "c1",
        status: "completed", extra: true,
      },
    })).toThrow(ValidationError);
  });

  it("requires a snapshot first and rejects another Session", () => {
    const validator = sessionContextFollowContract.createOutputValidator!({ sessionId: "session-1" });
    expect(() => validator.parse({ type: "context-updated", snapshot })).toThrow(ValidationError);
    expect(validator.parse({ type: "snapshot", snapshot })).toEqual({ type: "snapshot", snapshot });
    expect(() => validator.parse({
      type: "context-updated",
      snapshot: { ...snapshot, sessionId: "session-2" },
    })).toThrow(ValidationError);

    const empty = sessionContextFollowContract.createOutputValidator!({ sessionId: "session-1" });
    expect(() => empty.end()).toThrow(ValidationError);
  });

  it("strictly validates effective history pages", () => {
    const page = {
      sessionId: "session-1",
      surfaceGeneration: 1,
      entries: [
        {
          kind: "message", sequence: 1, timestamp: "2026-10-18T00:00:00.000Z",
          message: {
            id: "m1", role: "user",
            content: [
              { type: "text", text: "hello" },
              { type: "reasoning", text: "think" },
              { type: "tool-call", id: "call-1", name: "read", arguments: "{}" },
              {
                type: "tool-result", toolCallId: "call-1", isError: false,
                content: [{ type: "text", text: "result" }],
              },
            ],
          },
        },
        {
          kind: "summary-checkpoint", sequence: 9, timestamp: "2026-10-18T00:00:01.000Z",
          message: { id: "m2", role: "user", content: [{ type: "text", text: "summary" }] },
          compactionId: "c1", coveredStart: 1, coveredEnd: 8, summaryVersion: 1,
        },
      ],
      nextCursor: { surfaceGeneration: 1, offset: 2 },
    };
    expect(sessionHistoryContract.parseOutput(page)).toEqual(page);
    expect(sessionHistoryContract.parseOutput({ ...page, nextCursor: null }))
      .toEqual({ ...page, nextCursor: null });

    expect(() => sessionHistoryContract.parseOutput({ ...page, extra: 1 })).toThrow(ValidationError);
    expect(() => sessionHistoryContract.parseOutput({
      ...page, entries: [{ ...page.entries[0], kind: "summary" }],
    })).toThrow(ValidationError);
    expect(() => sessionHistoryContract.parseOutput({
      ...page, entries: [{ ...page.entries[0], sequence: 0 }],
    })).toThrow(ValidationError);
    expect(() => sessionHistoryContract.parseOutput({
      ...page,
      entries: [{
        ...page.entries[0],
        message: { id: "m1", role: "system", content: [] },
      }],
    })).toThrow(ValidationError);
    expect(() => sessionHistoryContract.parseOutput({
      ...page,
      entries: [{
        ...page.entries[1],
        summaryVersion: 2,
      }],
    })).toThrow(ValidationError);
    expect(() => sessionHistoryContract.parseOutput({
      ...page,
      entries: [{
        ...page.entries[0],
        message: { id: "m1", role: "user", content: [{ type: "image", text: "x" }] },
      }],
    })).toThrow(ValidationError);
  });

  it("accepts exactly one unary output", () => {
    const validator = sessionContextContract.createOutputValidator!({ sessionId: "session-1" });
    expect(validator.parse(snapshot)).toEqual(snapshot);
    expect(() => validator.parse(snapshot)).toThrow(ValidationError);
    const empty = sessionHistoryContract.createOutputValidator!({ sessionId: "s", limit: 1 });
    expect(() => empty.end()).toThrow(ValidationError);
  });
});
