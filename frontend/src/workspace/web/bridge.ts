import { AgentTurnV2Controller } from "../../../electron/ipc/agent/v2.js";
import { AgentCommandController } from "../../../electron/ipc/command/controller.js";
import { ProjectController } from "../../../electron/ipc/project/controller.js";
import { createProjectHandlers } from "../../../electron/ipc/project/handler.js";
import { ResourceController } from "../../../electron/ipc/resource/controller.js";
import { SessionContextController } from "../../../electron/ipc/session-context/controller.js";
import { createDesktopAgentApi } from "../../../electron/preload/agent.js";
import { createDesktopProjectApi } from "../../../electron/preload/project.js";
import { createDesktopResourceApi } from "../../../electron/preload/resource.js";
import { createDesktopSessionApi } from "../../../electron/preload/session.js";
import type { DesktopAgentCommandResult, DesktopAgentFailure } from "../../../shared/agent.js";
import * as agent from "../../../shared/agent/channels.js";
import { parseDesktopRequestId } from "../../../shared/agent/validation.js";
import * as project from "../../../shared/project/channels.js";
import * as resource from "../../../shared/resource/channels.js";
import * as session from "../../../shared/session/channels.js";
import type { LocalPathPicker } from "./Paths.js";
import { WebWorkspaceHost } from "./host.js";

export function createWebWorkspace(pick: LocalPathPicker, host = new WebWorkspaceHost()) {
  const turns = new AgentTurnV2Controller(host);
  const commands = new AgentCommandController(host);
  const projects = new ProjectController(host);
  const projectCalls = createProjectHandlers(host);
  const resources = new ResourceController(host);
  const sessions = new SessionContextController(host);
  const events = new EventTarget();
  const ownerId = 0;
  const target = (channel: string) => ({
    ownerId, isDestroyed: () => false,
    send: (detail: unknown) => events.dispatchEvent(new CustomEvent(channel, { detail })),
  });
  const agentTarget = target(agent.AGENT_TURN_UPDATE_CHANNEL);
  const projectTarget = target(project.PROJECT_EVENT_CHANNEL);
  const resourceTarget = target(resource.RESOURCE_EVENT_CHANNEL);
  const sessionTarget = target(session.SESSION_CONTEXT_EVENT_CHANNEL);

  const handlers: Readonly<Record<string, (input: unknown) => unknown>> = Object.freeze({
    [agent.AGENT_TURN_START_CHANNEL]: input => accepted(turns.start(agentTarget, input)),
    [agent.AGENT_TURN_CANCEL_CHANNEL]: input => turns.cancel(ownerId, parseDesktopRequestId(input)),
    [agent.AGENT_COMMAND_START_CHANNEL]: input => accepted(commands.start(agentTarget, input)),
    [agent.AGENT_COMMAND_CANCEL_CHANNEL]: input => commands.cancel(ownerId, parseDesktopRequestId(input)),
    [project.PROJECT_LIST_CHANNEL]: projectCalls.list,
    [project.PROJECT_CREATE_CHANNEL]: projectCalls.create,
    [project.PROJECT_GET_CHANNEL]: projectCalls.get,
    [project.PROJECT_SESSIONS_CHANNEL]: projectCalls.getSessions,
    [project.PROJECT_NODE_REVIEW_CHANNEL]: projectCalls.review,
    [project.PROJECT_AUTORUN_START_CHANNEL]: projectCalls.autoRunStart,
    [project.PROJECT_AUTORUN_PAUSE_CHANNEL]: projectCalls.autoRunPause,
    [project.PROJECT_AUTORUN_RESUME_CHANNEL]: projectCalls.autoRunResume,
    [project.PROJECT_AUTORUN_GET_CHANNEL]: projectCalls.autoRunGet,
    [project.PROJECT_TURN_START_CHANNEL]: input => projects.startTurn(projectTarget, input),
    [project.PROJECT_TURN_CANCEL_CHANNEL]: input => projects.cancel(ownerId, String(input)),
    [project.PROJECT_FOLLOW_START_CHANNEL]: input => projects.startFollow(projectTarget, input),
    [project.PROJECT_CHOOSE_WORKSPACE_CHANNEL]: async () => ok((await pick("workspace"))[0] ?? null),
    [resource.RESOURCE_BROWSE_CHANNEL]: input => resources.browse(input),
    [resource.RESOURCE_FOLDER_CREATE_CHANNEL]: input => resources.createFolder(input),
    [resource.RESOURCE_FOLDER_ORGANIZE_CHANNEL]: input => resources.organizeFolder(input),
    [resource.RESOURCE_FOLDER_DELETE_CHANNEL]: input => resources.deleteFolder(resourceTarget, input),
    [resource.RESOURCE_UPDATE_CHANNEL]: input => resources.update(input),
    [resource.RESOURCE_REPLACE_CHANNEL]: input => resources.replace(resourceTarget, input),
    [resource.RESOURCE_DELETE_CHANNEL]: input => resources.delete(input),
    [resource.RESOURCE_IMPORT_START_CHANNEL]: input => resources.startImport(resourceTarget, input),
    [resource.RESOURCE_FOLLOW_START_CHANNEL]: input => resources.startFollow(resourceTarget, input),
    [resource.RESOURCE_CANCEL_CHANNEL]: input => resources.cancel(ownerId, input),
    [resource.RESOURCE_CHOOSE_FILES_CHANNEL]: async () => ok((await pick("files")).map(path => ({ kind: "file", path }))),
    [resource.RESOURCE_CHOOSE_DIRECTORY_CHANNEL]: async () => ok((await pick("directory")).map(path => ({ kind: "directory", path }))),
    [resource.RESOURCE_CHOOSE_REPLACEMENT_CHANNEL]: async () => ok((await pick("replacement"))[0] ?? null),
    [session.SESSION_CONTEXT_GET_CHANNEL]: input => sessions.getContext(input),
    [session.SESSION_CONTEXT_HISTORY_CHANNEL]: input => sessions.getHistory(input),
    [session.SESSION_CONTEXT_FOLLOW_START_CHANNEL]: input => sessions.startContextFollow(sessionTarget, input),
    [session.SESSION_CONTEXT_FOLLOW_CANCEL_CHANNEL]: input => sessions.cancelContextFollow(ownerId, input),
  });

  const listeners = new Map<(event: unknown, value: unknown) => void, EventListener>();
  const bridge = {
    async invoke(channel: string, input: unknown): Promise<unknown> {
      if (!Object.hasOwn(handlers, channel)) throw new Error("Unknown workspace command");
      return handlers[channel]!(input);
    },
    on(channel: string, listener: (event: unknown, value: unknown) => void): void {
      const receive: EventListener = event => listener(event, (event as CustomEvent<unknown>).detail);
      listeners.set(listener, receive);
      events.addEventListener(channel, receive);
    },
    removeListener(channel: string, listener: (event: unknown, value: unknown) => void): void {
      const receive = listeners.get(listener);
      if (receive === undefined) return;
      listeners.delete(listener);
      events.removeEventListener(channel, receive);
    },
  };

  return {
    agent: createDesktopAgentApi(bridge),
    project: createDesktopProjectApi(bridge),
    resource: createDesktopResourceApi(bridge),
    session: createDesktopSessionApi(bridge),
  };
}

function accepted(failure: DesktopAgentFailure | null): DesktopAgentCommandResult {
  return failure === null ? { type: "accepted" } : { type: "rejected", failure };
}

function ok<T>(value: T) {
  return { type: "ok", value } as const;
}
