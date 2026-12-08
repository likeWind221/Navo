import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { Context } from "../../src/lifecycle.js";
import { afterEach, describe, expect, it } from "vitest";

import { StorageService } from "../../src/storage/index.js";
import { createEventId, createMessageId, createSessionId, createStepId, createTurnId } from "../../src/brand/index.js";
import { SessionStore } from "../../src/session/index.js";
import { STORAGE_APPLICATION_ID } from "../../src/storage/schema.js";

const contexts: Context[] = [];
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(contexts.splice(0).map(ctx => ctx.close()));
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

async function databasePath(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "navo-storage-"));
  roots.push(root);
  const path = join(root, "home", "navo.db");
  await mkdir(dirname(path));
  return path;
}

async function open(path: string): Promise<Context> {
  const ctx = new Context();
  contexts.push(ctx);
  ctx.storage = new StorageService(ctx, { path });
  return ctx;
}

async function close(ctx: Context): Promise<void> {
  contexts.splice(contexts.indexOf(ctx), 1);
  await ctx.close();
}

function raw(path: string, statement: string): void {
  const db = new DatabaseSync(path);
  try {
    db.exec(statement);
  } finally {
    db.close();
  }
}

describe("StorageService", () => {
  it("closes SQLite after every shutdown callback settles, even when one fails", async () => {
    const path = await databasePath();
    const ctx = await open(path);
    const gate = Promise.withResolvers<void>();
    let closed = false;
    let readBeforeClose = false;
    ctx.storage.beforeClose(async () => { throw new Error("cleanup failed"); });
    ctx.storage.beforeClose(async () => {
      await gate.promise;
      ctx.storage.loadEvents("project");
      readBeforeClose = true;
    });
    const closing = expect(close(ctx).finally(() => { closed = true; }))
      .rejects.toThrow("Could not close Discover services.");
    await new Promise<void>(resolve => setImmediate(resolve));
    const closedBeforeRelease = closed;
    gate.resolve();
    await closing;
    expect(closedBeforeRelease).toBe(false);
    expect(readBeforeClose).toBe(true);
    expect(() => ctx.storage.loadEvents("project")).toThrow();
  });

  it.each(["mailbox", "resource"] as const)("reopens contiguous %s events", async domain => {
    const path = await databasePath();
    const first = await open(path);
    first.storage.write(tx => tx.appendEvents({ domain, ownerId: "p1", projectId: "p1", firstSeq: 1, events: [{ sequence: 1 }, { sequence: 2 }] }), () => {});
    await close(first);
    const second = await open(path);
    expect(second.storage.loadEvents(domain).get("p1")?.events).toEqual([{ sequence: 1 }, { sequence: 2 }]);
  });

  it("reopens owners in the order of their first stored event", async () => {
    const path = await databasePath();
    const first = await open(path);
    const append = (ownerId: string, firstSeq: number) => first.storage.write(
      tx => tx.appendEvents({ domain: "node", ownerId, projectId: "p1", firstSeq, events: [{ ownerId, firstSeq }] }),
      () => {},
    );
    append("c", 1);
    append("a", 1);
    append("c", 2);
    append("b", 1);
    append("a", 2);
    const before = [...first.storage.loadEvents("node")];
    await close(first);

    const second = await open(path);
    const after = [...second.storage.loadEvents("node")];
    expect(after.map(([ownerId, history]) => [ownerId, history.events.length])).toEqual([["c", 2], ["a", 2], ["b", 1]]);
    expect(after).toEqual(before);
  });

  it("initializes a new database and reads committed events after reopening", async () => {
    const path = await databasePath();
    const first = await open(path);
    first.storage.write(tx => {
      tx.appendEvents({ domain: "project", ownerId: "p1", projectId: "p1", firstSeq: 1, events: [{ n: 1 }, { n: 2 }] });
      tx.bindWorkspace({ projectId: "p1", root: "/work/p1" });
    }, () => {});
    await close(first);

    const db = new DatabaseSync(path);
    expect(db.prepare("PRAGMA application_id").get()).toEqual({ application_id: STORAGE_APPLICATION_ID });
    expect(db.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
    db.close();

    const second = await open(path);
    expect([...second.storage.loadEvents("project")]).toEqual([["p1", { projectId: "p1", events: [{ n: 1 }, { n: 2 }] }]]);
    expect(second.storage.loadWorkspaceBindings()).toEqual([{ projectId: "p1", root: "/work/p1" }]);
  });

  it("closes an interrupted compaction before closing its Turn on restart", async () => {
    const path = await databasePath();
    const first = await open(path);
    const sessionId = createSessionId("orphan-compaction");
    const turnId = createTurnId("interrupted-turn");
    const timestamp = "2026-10-17T10:00:00.000Z";
    first.storage.write(tx => tx.appendEvents({
      domain: "session",
      ownerId: sessionId,
      projectId: null,
      firstSeq: 1,
      events: [
        { id: createEventId("event-1"), sessionId, sequence: 1, timestamp,
          type: "turn-started", data: { turnId } },
        { id: createEventId("event-2"), sessionId, sequence: 2, timestamp,
          type: "compaction-started", data: {
            turnId, compactionId: "compaction-1", trigger: "overflow",
            coveredStart: 1, coveredEnd: 1,
          } },
      ],
    }), () => {});
    await close(first);

    const recovered = await open(path);
    const events = recovered.storage.loadEvents("session").get(sessionId)?.events as
      readonly { readonly type: string; readonly data?: { readonly status?: string } }[] | undefined;
    expect(events?.map(event => event.type)).toEqual([
      "turn-started",
      "compaction-started",
      "compaction-ended",
      "error",
      "turn-ended",
    ]);
    expect(events?.[2]).toMatchObject({
      type: "compaction-ended",
      data: { compactionId: "compaction-1", status: "interrupted" },
    });
  });

  it("preserves an installed checkpoint while reconciling its interrupted transaction", async () => {
    const path = await databasePath();
    const first = await open(path);
    const sessionId = createSessionId("checkpoint-recovery");
    const turnId = createTurnId("checkpoint-turn");
    const stepId = createStepId("checkpoint-step");
    const checkpointId = createMessageId("recovered-checkpoint");
    const timestamp = "2026-10-17T10:00:00.000Z";
    first.storage.write(tx => tx.appendEvents({
      domain: "session",
      ownerId: sessionId,
      projectId: null,
      firstSeq: 1,
      events: [
        { id: createEventId("checkpoint-event-1"), sessionId, sequence: 1, timestamp,
          type: "turn-started", data: { turnId } },
        { id: createEventId("checkpoint-event-2"), sessionId, sequence: 2, timestamp,
          type: "user-message", data: { message: {
            id: createMessageId("old-user"), role: "user",
            content: [{ type: "text", text: "old context" }],
          } } },
        { id: createEventId("checkpoint-event-3"), sessionId, sequence: 3, timestamp,
          type: "assistant-message", data: {
            turnId, stepId, message: { id: createMessageId("old-assistant"), role: "assistant",
              content: [{ type: "text", text: "old answer" }] },
            finishReason: { kind: "stop" },
          } },
        { id: createEventId("checkpoint-event-4"), sessionId, sequence: 4, timestamp,
          type: "compaction-started", data: {
            turnId, compactionId: "compaction-committed", trigger: "overflow",
            coveredStart: 2, coveredEnd: 3,
          } },
        { id: createEventId("checkpoint-event-5"), sessionId, sequence: 5, timestamp,
          type: "compaction-checkpoint", surfaceOp: { op: "replace", start: 2, end: 3 },
          data: {
            turnId, compactionId: "compaction-committed",
            message: { id: checkpointId, role: "user",
              content: [{ type: "text", text: "<compacted-summary>saved checkpoint</compacted-summary>" }] },
            coveredStart: 2, coveredEnd: 3, summaryVersion: 1,
          } },
      ],
    }), () => {});
    await close(first);

    const recovered = await open(path);
    recovered.sessions = new SessionStore(recovered, { persistence: true });
    expect(recovered.sessions.deriveMessages(sessionId).map(message => message.id)).toEqual([checkpointId]);
    const events = recovered.storage.loadEvents("session").get(sessionId)?.events as
      readonly { readonly type: string; readonly data?: { readonly compactionId?: string; readonly status?: string } }[] | undefined;
    expect(events?.filter(event => event.type === "compaction-ended")).toHaveLength(1);
    expect(events?.find(event => event.type === "compaction-ended")).toMatchObject({
      data: { compactionId: "compaction-committed", status: "interrupted" },
    });
    expect(events?.findIndex(event => event.type === "compaction-ended"))
      .toBeLessThan(events?.findIndex(event => event.type === "turn-ended") ?? -1);
  });

  it("closes an interrupted manual compaction without inventing a Turn", async () => {
    const path = await databasePath();
    const first = await open(path);
    const sessionId = createSessionId("orphan-manual-compaction");
    const timestamp = "2026-10-17T10:00:00.000Z";
    first.storage.write(tx => tx.appendEvents({
      domain: "session",
      ownerId: sessionId,
      projectId: null,
      firstSeq: 1,
      events: [
        { id: createEventId("manual-event-1"), sessionId, sequence: 1, timestamp,
          type: "user-message", data: { message: {
            id: createMessageId("manual-user"), role: "user",
            content: [{ type: "text", text: "history" }],
          } } },
        { id: createEventId("manual-event-2"), sessionId, sequence: 2, timestamp,
          type: "compaction-started", data: {
            compactionId: "manual-compaction", trigger: "manual",
            coveredStart: 1, coveredEnd: 1,
          } },
      ],
    }), () => {});
    await close(first);

    const recovered = await open(path);
    const events = recovered.storage.loadEvents("session").get(sessionId)?.events as
      readonly { readonly type: string; readonly data?: { readonly compactionId?: string; readonly status?: string; readonly turnId?: string } }[] | undefined;
    expect(events?.map(event => event.type)).toEqual([
      "user-message",
      "compaction-started",
      "compaction-ended",
    ]);
    expect(events?.[2]).toMatchObject({
      data: { compactionId: "manual-compaction", status: "interrupted" },
    });
    expect(events?.[2]?.data).not.toHaveProperty("turnId");
  });

  it("preserves a manual checkpoint while reconciling its interrupted transaction", async () => {
    const path = await databasePath();
    const first = await open(path);
    const sessionId = createSessionId("manual-checkpoint-recovery");
    const stepId = createStepId("manual-checkpoint-step");
    const checkpointId = createMessageId("manual-recovered-checkpoint");
    const timestamp = "2026-10-17T10:00:00.000Z";
    first.storage.write(tx => tx.appendEvents({
      domain: "session",
      ownerId: sessionId,
      projectId: null,
      firstSeq: 1,
      events: [
        { id: createEventId("manual-checkpoint-1"), sessionId, sequence: 1, timestamp,
          type: "user-message", data: { message: {
            id: createMessageId("manual-old-user"), role: "user",
            content: [{ type: "text", text: "old context" }],
          } } },
        { id: createEventId("manual-checkpoint-2"), sessionId, sequence: 2, timestamp,
          type: "assistant-message", data: {
            turnId: createTurnId("manual-old-turn"), stepId,
            message: { id: createMessageId("manual-old-assistant"), role: "assistant",
              content: [{ type: "text", text: "old answer" }] },
            finishReason: { kind: "stop" },
          } },
        { id: createEventId("manual-checkpoint-3"), sessionId, sequence: 3, timestamp,
          type: "compaction-started", data: {
            compactionId: "manual-committed", trigger: "manual",
            coveredStart: 1, coveredEnd: 2,
          } },
        { id: createEventId("manual-checkpoint-4"), sessionId, sequence: 4, timestamp,
          type: "compaction-checkpoint", surfaceOp: { op: "replace", start: 1, end: 2 },
          data: {
            compactionId: "manual-committed",
            message: { id: checkpointId, role: "user",
              content: [{ type: "text", text: "<compacted-summary>saved checkpoint</compacted-summary>" }] },
            coveredStart: 1, coveredEnd: 2, summaryVersion: 1,
          } },
      ],
    }), () => {});
    await close(first);

    const recovered = await open(path);
    recovered.sessions = new SessionStore(recovered, { persistence: true });
    expect(recovered.sessions.deriveMessages(sessionId).map(message => message.id)).toEqual([checkpointId]);
    const events = recovered.storage.loadEvents("session").get(sessionId)?.events as
      readonly { readonly type: string; readonly data?: { readonly compactionId?: string; readonly status?: string } }[] | undefined;
    expect(events?.filter(event => event.type === "compaction-checkpoint")).toHaveLength(1);
    expect(events?.filter(event => event.type === "compaction-ended")).toHaveLength(1);
    expect(events?.find(event => event.type === "compaction-ended")).toMatchObject({
      data: { compactionId: "manual-committed", status: "interrupted" },
    });
  });

  it("refuses unknown schema versions, foreign databases and unreadable files", async () => {
    const newer = await databasePath();
    await close(await open(newer));
    raw(newer, "PRAGMA user_version = 99");
    await expect(open(newer)).rejects.toMatchObject({ code: "schema-unsupported" });

    const foreign = await databasePath();
    raw(foreign, "CREATE TABLE other (id TEXT)");
    await expect(open(foreign)).rejects.toMatchObject({ code: "schema-unsupported" });

    const garbage = await databasePath();
    await open(garbage).then(close);
    await rm(garbage);
    await writeFile(garbage, "not a sqlite database".repeat(64), "utf8");
    await expect(open(garbage)).rejects.toMatchObject({ code: "storage-unavailable" });
  });

  it("applies memory changes only after commit and drops them on rollback", async () => {
    const ctx = await open(":memory:");
    const applied: string[] = [];

    expect(() => ctx.storage.atomic(() => {
      ctx.storage.write(tx => tx.appendEvents({
        domain: "project", ownerId: "p1", projectId: "p1", firstSeq: 1, events: [{}],
      }), () => applied.push("event"));
      ctx.storage.write(tx => tx.bindWorkspace({ projectId: "p1", root: "/same" }), () => applied.push("bind"));
      ctx.storage.write(tx => tx.bindWorkspace({ projectId: "p2", root: "/same" }), () => applied.push("conflict"));
    })).toThrow(expect.objectContaining({ code: "write-failed" }));
    expect(applied).toEqual([]);
    expect(ctx.storage.loadEvents("project").size).toBe(0);
    expect(ctx.storage.loadWorkspaceBindings()).toEqual([]);

    const result = ctx.storage.atomic(() => {
      ctx.storage.write(tx => tx.appendEvents({
        domain: "project", ownerId: "p1", projectId: "p1", firstSeq: 1, events: [{}],
      }), () => applied.push("event"));
      ctx.storage.write(tx => tx.bindWorkspace({ projectId: "p1", root: "/same" }), () => applied.push("bind"));
      expect(applied).toEqual([]);
      return "done";
    });
    expect(result).toBe("done");
    expect(applied).toEqual(["event", "bind"]);
  });

  it("commits Node and Roadmap histories of several owners together or not at all", async () => {
    const ctx = await open(":memory:");
    const applied: string[] = [];
    const append = (domain: "node" | "roadmap", ownerId: string, firstSeq: number) => ctx.storage.write(
      tx => tx.appendEvents({ domain, ownerId, projectId: "p1", firstSeq, events: [{ ownerId, firstSeq }] }),
      () => applied.push(`${domain}:${ownerId}#${firstSeq}`),
    );

    expect(() => ctx.storage.atomic(() => {
      append("node", "a", 1);
      append("node", "b", 1);
      append("roadmap", "p1", 2);
    })).toThrow(expect.objectContaining({ code: "sequence-conflict" }));
    expect(applied).toEqual([]);
    expect(ctx.storage.loadEvents("node").size).toBe(0);

    ctx.storage.atomic(() => {
      append("node", "a", 1);
      append("node", "b", 1);
      append("roadmap", "p1", 1);
      append("node", "a", 2);
    });
    expect(applied).toEqual(["node:a#1", "node:b#1", "roadmap:p1#1", "node:a#2"]);
    expect([...ctx.storage.loadEvents("node")].map(([id, history]) => [id, history.events.length])).toEqual([["a", 2], ["b", 1]]);
    expect(ctx.storage.loadEvents("roadmap").get("p1")?.events).toEqual([{ ownerId: "p1", firstSeq: 1 }]);
    expect(ctx.storage.loadEvents("project").size).toBe(0);
  });

  it("rejects appends that do not continue the stored sequence", async () => {
    const ctx = await open(":memory:");
    const append = (firstSeq: number) => ctx.storage.write(tx => tx.appendEvents({
      domain: "project", ownerId: "p1", projectId: "p1", firstSeq, events: [{}],
    }), () => {});

    expect(() => append(2)).toThrow(expect.objectContaining({ code: "sequence-conflict" }));
    append(1);
    expect(() => append(1)).toThrow(expect.objectContaining({ code: "sequence-conflict" }));
    append(2);
    expect(ctx.storage.loadEvents("project").get("p1")?.events).toHaveLength(2);
  });

  it("reports stored rows that cannot be decoded", async () => {
    const path = await databasePath();
    await close(await open(path));
    raw(path, "INSERT INTO events VALUES ('project', 'p1', 1, 'p1', '{broken')");
    const ctx = await open(path);

    expect(() => ctx.storage.loadEvents("project")).toThrow(expect.objectContaining({ code: "invalid-record" }));
  });

  it("reports an owner whose events are filed under different Projects", async () => {
    const path = await databasePath();
    await close(await open(path));
    raw(path, "INSERT INTO events VALUES ('project', 'p1', 1, 'p1', '{}'), ('project', 'p1', 2, 'p2', '{}')");
    const ctx = await open(path);

    expect(() => ctx.storage.loadEvents("project")).toThrow(expect.objectContaining({
      code: "invalid-record",
      message: expect.stringContaining("project event p1#2"),
    }));
  });
});
