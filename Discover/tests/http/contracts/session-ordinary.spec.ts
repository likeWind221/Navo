import { describe, expect, it } from "vitest";

import {
  sessionArchiveContract,
  sessionCreateContract,
  sessionListContract,
  sessionRenameContract,
  sessionRestoreContract,
} from "../../../shared/http/session.js";
import { ValidationError } from "../../../shared/http/errors.js";

const entry = {
  sessionId: "ordinary-1", title: "Conversation", status: "active" as const,
  createdAt: "2026-10-27T00:00:00.000Z", updatedAt: "2026-10-27T00:00:00.000Z", revision: 1,
};

describe("ordinary Session HTTP contracts", () => {
  it("validates create, list and mutation inputs", () => {
    expect(sessionCreateContract.parseInput({ title: " Work " })).toEqual({ title: " Work " });
    expect(sessionListContract.parseInput({ limit: 1, status: "all" })).toEqual({
      limit: 1, query: "", status: "all",
    });
    expect(sessionRenameContract.parseInput({ sessionId: "ordinary-1", title: "Renamed", expectedRevision: 1 }))
      .toEqual({ sessionId: "ordinary-1", title: "Renamed", expectedRevision: 1 });
    for (const invalid of [
      { limit: 1, status: "all", extra: true },
      { limit: 0, status: "all" },
      { limit: 1, status: "all", query: "x".repeat(257) },
      { limit: 1, status: "all", cursor: { catalogRevision: 1, offset: 0, query: "", status: "all", extra: true } },
    ]) expect(() => sessionListContract.parseInput(invalid)).toThrow(ValidationError);
  });

  it("binds cursors to scope and accepts the empty query emitted by the service", () => {
    const cursor = { catalogRevision: 1, offset: 1, query: "", status: "all" as const };
    expect(sessionListContract.parseInput({ limit: 1, status: "all", cursor })).toEqual({
      limit: 1, query: "", status: "all", cursor,
    });
    expect(() => sessionListContract.parseInput({ limit: 1, status: "active", cursor })).toThrow(ValidationError);
    expect(sessionListContract.parseOutput({ catalogRevision: 1, entries: [entry], nextCursor: cursor }))
      .toEqual({ catalogRevision: 1, entries: [entry], nextCursor: cursor });
    expect(sessionListContract.parseOutput({ catalogRevision: 0, entries: [], nextCursor: null }))
      .toEqual({ catalogRevision: 0, entries: [], nextCursor: null });
  });

  it("rejects missing, repeated, and malformed unary outputs", () => {
    const validator = sessionCreateContract.createOutputValidator!({});
    expect(() => validator.end()).toThrow(ValidationError);
    expect(validator.parse(entry)).toEqual(entry);
    expect(() => validator.parse(entry)).toThrow(ValidationError);
    expect(() => sessionArchiveContract.parseOutput({ ...entry, status: "pending" })).toThrow(ValidationError);
    expect(() => sessionRestoreContract.parseOutput({ ...entry, revision: 0 })).toThrow(ValidationError);

    const archiveValidator = sessionArchiveContract.createOutputValidator!({ sessionId: "ordinary-1", expectedRevision: 1 });
    expect(archiveValidator.parse({ ...entry, status: "archived" })).toMatchObject({ status: "archived" });
    const wrongSessionValidator = sessionArchiveContract.createOutputValidator!({ sessionId: "ordinary-1", expectedRevision: 1 });
    expect(() => wrongSessionValidator.parse({ ...entry, sessionId: "other", status: "archived" })).toThrow(ValidationError);
    const listValidator = sessionListContract.createOutputValidator!({ limit: 1, query: "", status: "all" });
    expect(() => listValidator.parse({ catalogRevision: 1, entries: [entry, entry], nextCursor: null })).toThrow(ValidationError);
    const wrongCursorValidator = sessionListContract.createOutputValidator!({ limit: 1, query: "", status: "all" });
    expect(() => wrongCursorValidator.parse({ catalogRevision: 1, entries: [entry], nextCursor: {
      catalogRevision: 1, offset: 3, query: "", status: "all",
    } })).toThrow(ValidationError);
    const emptyPageValidator = sessionListContract.createOutputValidator!({
      limit: 1, query: "", status: "all", cursor: { catalogRevision: 1, offset: 2, query: "", status: "all" },
    });
    expect(() => emptyPageValidator.parse({ catalogRevision: 1, entries: [], nextCursor: {
      catalogRevision: 1, offset: 2, query: "", status: "all",
    } })).toThrow(ValidationError);
    const staleRevisionValidator = sessionListContract.createOutputValidator!({
      limit: 1, query: "", status: "all", cursor: { catalogRevision: 2, offset: 0, query: "", status: "all" },
    });
    expect(() => staleRevisionValidator.parse({ catalogRevision: 1, entries: [], nextCursor: null })).toThrow(ValidationError);
  });
});
