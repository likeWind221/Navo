import { afterEach, describe, expect, it, vi } from "vitest";

import { createSessionTurnHandler } from "../../../src/host/http/session/turn.js";
import { createRuntime, disposeRuntimes } from "../../helpers/runtime.js";

afterEach(async () => {
  vi.useRealTimers();
  await disposeRuntimes();
});

const config = { model: { provider: "mock", model: "test" } };

describe("Session turn retries", () => {
  it("fails an incomplete visible stream without retrying", async () => {
    const kit = await createRuntime([
      {
        kind: "events",
        events: [
          { type: "content-started", contentIndex: 0, contentType: "text" },
          { type: "content-delta", contentIndex: 0, contentType: "text", delta: "partial" },
        ],
      },
      { kind: "events", events: [{ type: "finished", reason: { kind: "stop" } }] },
    ]);

    const events = await run(kit, "broken");

    expect(events[0]).toMatchObject({ type: "turn-started" });
    expect(events).toContainEqual(expect.objectContaining({ type: "content-delta", delta: "partial" }));
    expect(events.at(-1)).toMatchObject({ type: "turn-failed", failure: { code: "stream-incomplete" } });
    expect(kit.adapter.remainingEntries).toBe(1);
  });

  it("does not retry a provider error after publishing visible text", async () => {
    const kit = await createRuntime([
      {
        kind: "error",
        eventsBeforeError: [
          { type: "content-started", contentIndex: 0, contentType: "text" },
          { type: "content-delta", contentIndex: 0, contentType: "text", delta: "visible" },
        ],
        error: new Error("socket failed"),
      },
      { kind: "events", events: [{ type: "finished", reason: { kind: "stop" } }] },
    ]);

    const events = await run(kit, "published");

    expect(events.at(-1)).toMatchObject({
      type: "turn-failed",
      failure: { code: "stream-output-interrupted" },
    });
    expect(kit.adapter.remainingEntries).toBe(1);
  });

  it("does not retry after publishing a reasoning block", async () => {
    vi.useFakeTimers();
    const kit = await createRuntime([
      {
        kind: "error",
        eventsBeforeError: [
          { type: "content-started", contentIndex: 0, contentType: "reasoning" },
          { type: "content-delta", contentIndex: 0,
            contentType: "reasoning", delta: "reasoning" },
        ],
        error: new Error("socket failed"),
      },
      {
        kind: "events",
        events: [
          { type: "content-started", contentIndex: 0, contentType: "text" },
          { type: "content-delta", contentIndex: 0, contentType: "text", delta: "recovered" },
          { type: "content-completed", contentIndex: 0, contentType: "text" },
          { type: "finished", reason: { kind: "stop" } },
        ],
      },
    ]);

    const pending = run(kit, "reasoning");
    await vi.runAllTimersAsync();
    const events = await pending;

    expect(events).toContainEqual(expect.objectContaining({ type: "content-started", kind: "reasoning" }));
    expect(events.at(-1)).toMatchObject({ type: "turn-failed", failure: { code: "stream-output-interrupted" } });
    expect(kit.adapter.remainingEntries).toBe(1);
  });
});

async function run(
  kit: Awaited<ReturnType<typeof createRuntime>>,
  suffix: string,
) {
  const handler = createSessionTurnHandler(kit.ctx, config);
  const events = [];
  for await (const event of handler({
    sessionId: `${suffix}-session`,
    requestId: `${suffix}-request`,
    text: suffix,
  }, new AbortController().signal)) events.push(event);
  return events;
}
