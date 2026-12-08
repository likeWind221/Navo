import { createReadStream } from "node:fs";
import { rm } from "node:fs/promises";
import { dirname } from "node:path";
import type { Context } from "../../../lifecycle.js";
import type { FastifyRequest } from "fastify";
import { parseContentCancelInput, parseContentRetryInput } from "../../../../shared/http/resource/content/validation.js";
import { parseResourceGraphStatusInput } from "../../../../shared/http/resource/graph.js";
import { parseResourceQueryInput } from "../../../../shared/http/resource/query/validation.js";
import { parseResourceSearchInput } from "../../../../shared/http/resource/search/validation.js";
import {
  parseFolderCreateInput, parseFolderDeleteInput, parseFolderOrganizeInput, parseLibraryInput,
  parseResourceDeleteInput, parseResourceReplaceInput, parseResourceUpdateInput, parseUserImportInput,
} from "../../../../shared/http/resource/validation.js";
import { parseResourceViewCopyInput } from "../../../../shared/http/resource/view.js";
import { resourceLibraryFollowContract, userImportContract } from "../../../../shared/http/resource.js";
import { createProjectId, createResourceId } from "../../../brand/index.js";
import { createResourceContentCancelHandler, createResourceContentRetryHandler } from "./content.js";
import { toResourceFailure } from "./failure.js";
import { createResourceFollowHandler } from "./follow.js";
import { createResourceGraphStatusHandler } from "./graph.js";
import { createResourceQueryHandler } from "./query.js";
import { createResourceSearchHandler } from "./search.js";
import { describeLibraryItem, describeLibrarySnapshot } from "./view.js";
import { HttpFailure, parseInput, requestSignal, sendEvents } from "../transport.js";
import type { HttpRouteContext } from "../transport.js";

export function registerResourceRoutes(ctx: Context, transport: HttpRouteContext): void {
  const { server, principal, access, shutdown } = transport;
  const base = "/api/v1/projects/:projectId/resources";

  function requireLocalPaths(): void {
    if (transport.localWorkspace !== true) {
      throw new HttpFailure(403, "forbidden", "This action requires the local workspace.");
    }
  }

  function scope(request: FastifyRequest) {
    const params = request.params as { projectId: string; resourceId?: string };
    access(principal(request), params.projectId);
    return params;
  }

  function input<T>(request: FastifyRequest, parse: (value: unknown) => T): T {
    const { projectId, resourceId } = scope(request);
    const body = request.body;
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      throw new HttpFailure(400, "invalid-request", "Expected an object body.");
    }
    const fields = body as Record<string, unknown>;
    if (("projectId" in fields && fields.projectId !== projectId)
      || (resourceId !== undefined && "resourceId" in fields && fields.resourceId !== resourceId)) {
      throw new HttpFailure(400, "invalid-request", "Body identifiers must match the requested resource.");
    }
    return parseInput(parse, { ...fields, projectId, ...(resourceId === undefined ? {} : { resourceId }) });
  }

  function action<TInput, TOutput>(suffix: string, parse: (value: unknown) => TInput,
    run: (input: TInput, signal: AbortSignal) => TOutput | Promise<TOutput>, method: "POST" | "PATCH" = "POST") {
    server.route({ method, url: base + suffix, async handler(request, reply) {
      const payload = input(request, parse);
      try {
        return await run(payload, requestSignal(reply, shutdown));
      } catch (error) {
        throw toResourceFailure(error);
      }
    } });
  }

  server.get(base, request => {
    const { projectId } = scope(request);
    const { path } = request.query as { path?: string };
    const payload = parseInput(parseLibraryInput, { projectId, path: path ?? null });
    try {
      return describeLibrarySnapshot(ctx, createProjectId(payload.projectId), payload.path);
    } catch (error) {
      throw toResourceFailure(error);
    }
  });
  server.post(base + "/events", (request, reply) => {
    const payload = input(request, parseLibraryInput);
    return sendEvents(reply, shutdown, signal => createResourceFollowHandler(ctx)(payload, signal),
      resourceLibraryFollowContract.createOutputValidator?.(payload));
  });
  server.post(base + "/imports", (request, reply) => {
    const payload = input(request, parseUserImportInput);
    requireLocalPaths();
    return sendEvents(reply, shutdown, async function* (signal) {
      try {
        yield* ctx.userResources.import({ ...payload, projectId: createProjectId(payload.projectId) }, signal);
      } catch (error) {
        throw toResourceFailure(error);
      }
    }, { parse: userImportContract.parseOutput, end() {} });
  });
  action("/folders", parseFolderCreateInput, payload => ctx.userResources.createFolder(createProjectId(payload.projectId), payload.path));
  action("/folders/move", parseFolderOrganizeInput, payload => ctx.userResources.organizeFolder(
    createProjectId(payload.projectId), payload.path, payload.targetPath));
  action("/folders/delete", parseFolderDeleteInput, (payload, signal) => ctx.userResources.deleteFolder({
    ...payload, projectId: createProjectId(payload.projectId), signal,
  }));
  action("/:resourceId", parseResourceUpdateInput, payload => describeLibraryItem(ctx, ctx.userResources.organizeResource({
    ...payload, projectId: createProjectId(payload.projectId), resourceId: createResourceId(payload.resourceId),
  })), "PATCH");
  action("/:resourceId/replace", parseResourceReplaceInput, async (payload, signal) => {
    requireLocalPaths();
    return describeLibraryItem(ctx, await ctx.userResources.replace({
      projectId: createProjectId(payload.projectId), resourceId: createResourceId(payload.resourceId),
      expectedRevision: payload.expectedRevision, operationId: payload.operationId,
    }, payload.sourcePath, signal));
  });
  action("/:resourceId/delete", parseResourceDeleteInput, async payload => {
    await ctx.userResources.delete({ ...payload, projectId: createProjectId(payload.projectId),
      resourceId: createResourceId(payload.resourceId) });
    return { resourceId: payload.resourceId, deleted: true };
  });
  action("/:resourceId/content/retry", parseContentRetryInput, createResourceContentRetryHandler(ctx));
  action("/:resourceId/content/cancel", parseContentCancelInput, createResourceContentCancelHandler(ctx));
  action("/query", parseResourceQueryInput, createResourceQueryHandler(ctx));
  action("/search", parseResourceSearchInput, createResourceSearchHandler(ctx));
  action("/graph/status", parseResourceGraphStatusInput, createResourceGraphStatusHandler(ctx));

  server.post(base + "/:resourceId/view-copy", async (request, reply) => {
    const payload = input(request, parseResourceViewCopyInput);
    try {
      const copy = await ctx.userResources.createViewCopy({
        ...payload, projectId: createProjectId(payload.projectId), resourceId: createResourceId(payload.resourceId),
      }, requestSignal(reply, shutdown));
      const stream = createReadStream(copy.copyPath);
      stream.once("close", () => { void rm(dirname(copy.copyPath), { recursive: true, force: true }).catch(() => {}); });
      reply.raw.once("close", () => stream.destroy());
      return reply.type("application/octet-stream")
        .header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(copy.name).replace(/['()*]/g, char =>
          `%${char.charCodeAt(0).toString(16)}`)}`).send(stream);
    } catch (error) {
      throw toResourceFailure(error);
    }
  });
}
