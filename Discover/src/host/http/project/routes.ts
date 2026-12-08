import type { Context } from "../../../lifecycle.js";
import type { FastifyRequest } from "fastify";
import type { ProjectRefInput, ProjectSummaryV1 } from "../../../../shared/http/project.js";
import { projectFollowContract } from "../../../../shared/http/project.js";
import { projectAutoRunFollowContract } from "../../../../shared/http/project/autorun.js";
import { createProjectTurnOutputValidator } from "../../../../shared/http/project/turn.js";
import {
  parseNodeReviewInput,
  parseProjectCreateInput,
  parseProjectMailboxInput,
  parseProjectRefInput,
  parseProjectTurnInput,
} from "../../../../shared/http/project/validation.js";
import { createProjectId } from "../../../brand/index.js";
import { createProjectAutoRunFollowHandler, getAutoRun, pauseAutoRun, resumeAutoRun, startAutoRun } from "./autorun.js";
import { toProjectFailure } from "./failure.js";
import { createProjectFollowHandler } from "./follow.js";
import { createProject, listResources, readMailbox, reviewNode } from "./operations.js";
import { describeRecovery } from "./session.js";
import { streamProjectTurn } from "./turn.js";
import { getProject, summarize } from "./view.js";
import {
  HttpFailure, parseInput, requestSignal, sendEvents, type HttpRouteContext,
} from "../transport.js";

const projectsPath = "/api/v1/projects";
const projectPath = `${projectsPath}/:projectId`;
const nodePath = `${projectPath}/nodes/:nodeId`;
type ProjectRoute = { Params: { projectId: string } };
type NodeRoute = { Params: { projectId: string; nodeId: string } };
type MailboxRoute = ProjectRoute & { Querystring: { afterSequence?: string; limit?: string } };

export function registerProjectRoutes(ctx: Context, transport: HttpRouteContext): void {
  const { server, principal, access, shutdown, localWorkspace = false } = transport;
  const followProject = createProjectFollowHandler(ctx);
  const followAutoRun = createProjectAutoRunFollowHandler(ctx);

  function project(request: FastifyRequest<ProjectRoute>): ProjectRefInput {
    const identity = principal(request);
    const input = parseInput(parseProjectRefInput, { projectId: request.params.projectId });
    access(identity, input.projectId);
    const present = ctx.projects.get(createProjectId(input.projectId));
    if (present === undefined) throw new HttpFailure(404, "project-not-found", "Project was not found.");
    return input;
  }

  server.get(projectsPath, async request => {
    const identity = principal(request);
    const projects = [...ctx.projects.list()].reverse().filter(item => {
      return transportMayAccess(access, identity, item.id);
    });
    return { projects: await Promise.all(projects.map(async item => describeProject(await summarize(ctx, item), localWorkspace))) };
  });
  server.post(projectsPath, async (request, reply) => {
    principal(request);
    if (!localWorkspace) throw new HttpFailure(403, "forbidden", "Workspace creation requires local access.");
    const input = parseInput(parseProjectCreateInput, request.body);
    const created = await projectAction(() => createProject(ctx, input));
    return reply.code(201).send(created);
  });
  server.get<ProjectRoute>(projectPath, async request => {
    const { projectId } = project(request);
    const detail = await projectAction(() => getProject(ctx, projectId));
    return { ...detail, project: describeProject(detail.project, localWorkspace) };
  });
  server.get<MailboxRoute>(`${projectPath}/mailbox`, async request => {
    const { projectId } = project(request);
    const input = parseInput(parseProjectMailboxInput, {
      projectId,
      afterSequence: request.query.afterSequence === undefined ? null : integerQuery(request.query.afterSequence),
      limit: request.query.limit === undefined ? 50 : integerQuery(request.query.limit),
    });
    return projectAction(() => readMailbox(ctx, input));
  });
  server.get<ProjectRoute>(`${projectPath}/project-resources`, async request => {
    const { projectId } = project(request);
    return projectAction(() => listResources(ctx, projectId));
  });
  server.get<ProjectRoute>(`${projectPath}/session-recovery`, async (request, reply) => {
    const { projectId } = project(request);
    return projectAction(() => describeRecovery(ctx, projectId, requestSignal(reply, shutdown)));
  });
  server.get<ProjectRoute>(`${projectPath}/events`, async (request, reply) => {
    const input = project(request);
    return sendEvents(reply, shutdown, async function* (signal) {
      for await (const snapshot of followProject(input, signal)) {
        const { detail } = snapshot;
        yield { ...snapshot, detail: { ...detail, project: describeProject(detail.project, localWorkspace) } };
      }
    }, projectFollowContract.createOutputValidator?.(input));
  });
  server.post<ProjectRoute>(`${projectPath}/main/turns`, async (request, reply) => {
    const { projectId } = project(request);
    const { target, ...input } = parseInput(parseProjectTurnInput, request.body);
    if (input.projectId !== projectId || target.kind !== "main") throw routeMismatch();
    const turn = { ...input, target };
    return sendEvents(reply, shutdown, signal => streamProjectTurn(ctx, turn, signal), createProjectTurnOutputValidator(turn));
  });
  server.post<NodeRoute>(`${nodePath}/review-turns`, async (request, reply) => {
    const { projectId } = project(request);
    const { target, ...input } = parseInput(parseProjectTurnInput, request.body);
    if (input.projectId !== projectId || target.kind !== "review"
      || target.nodeId !== request.params.nodeId) throw routeMismatch();
    const turn = { ...input, target };
    return sendEvents(reply, shutdown, signal => streamProjectTurn(ctx, turn, signal), createProjectTurnOutputValidator(turn));
  });
  server.post<NodeRoute>(`${nodePath}/review`, async request => {
    const { projectId } = project(request);
    const input = parseInput(parseNodeReviewInput, request.body);
    if (input.projectId !== projectId || input.nodeId !== request.params.nodeId) throw routeMismatch();
    return projectAction(() => reviewNode(ctx, input));
  });
  server.get<ProjectRoute>(`${projectPath}/autorun`, async request => {
    const input = project(request);
    return projectAction(() => getAutoRun(ctx, input));
  });
  server.get<ProjectRoute>(`${projectPath}/autorun/events`, async (request, reply) => {
    const input = project(request);
    return sendEvents(reply, shutdown, signal => followAutoRun(input, signal), projectAutoRunFollowContract.createOutputValidator?.(input));
  });
  const actions = { start: startAutoRun, pause: pauseAutoRun, resume: resumeAutoRun };
  for (const [name, action] of Object.entries(actions)) {
    server.post<ProjectRoute>(`${projectPath}/autorun/${name}`, async request => {
      const input = project(request);
      return projectAction(() => action(ctx, input));
    });
  }
}

function describeProject(project: ProjectSummaryV1, localWorkspace: boolean): ProjectSummaryV1 {
  return localWorkspace ? project : { ...project, workspaceRoot: null };
}

async function projectAction<T>(run: () => T | Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw toProjectFailure(error);
  }
}

function transportMayAccess(access: HttpRouteContext["access"], identity: string, projectId: string): boolean {
  try {
    access(identity, projectId);
    return true;
  } catch (error) {
    if (error instanceof HttpFailure && error.status === 403) return false;
    throw error;
  }
}

function integerQuery(value: string): number {
  return /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

function routeMismatch(): HttpFailure {
  return new HttpFailure(400, "invalid-request", "Request identifiers do not match this route.");
}
