import { ipcMain } from "electron";
import type { WebContents } from "electron";

import type { DesktopSessionEvent } from "../../shared/session.js";
import type { SessionContextController, SessionContextTarget } from "./session-context/controller.js";
import {
  SESSION_CONTEXT_EVENT_CHANNEL,
  SESSION_CONTEXT_FOLLOW_CANCEL_CHANNEL,
  SESSION_CONTEXT_FOLLOW_START_CHANNEL,
  SESSION_CONTEXT_GET_CHANNEL,
  SESSION_CONTEXT_HISTORY_CHANNEL,
} from "../../shared/session/channels.js";

export function registerSessionContextIpc(controller: SessionContextController): () => void {
  ipcMain.handle(SESSION_CONTEXT_GET_CHANNEL, (_event, candidate: unknown) =>
    controller.getContext(candidate));
  ipcMain.handle(SESSION_CONTEXT_HISTORY_CHANNEL, (_event, candidate: unknown) =>
    controller.getHistory(candidate));
  ipcMain.handle(SESSION_CONTEXT_FOLLOW_START_CHANNEL, (event, candidate: unknown) =>
    controller.startContextFollow(createTarget(event.sender), candidate));
  ipcMain.handle(SESSION_CONTEXT_FOLLOW_CANCEL_CHANNEL, (event, candidate: unknown) =>
    controller.cancelContextFollow(event.sender.id, candidate));
  return () => {
    ipcMain.removeHandler(SESSION_CONTEXT_GET_CHANNEL);
    ipcMain.removeHandler(SESSION_CONTEXT_HISTORY_CHANNEL);
    ipcMain.removeHandler(SESSION_CONTEXT_FOLLOW_START_CHANNEL);
    ipcMain.removeHandler(SESSION_CONTEXT_FOLLOW_CANCEL_CHANNEL);
  };
}

function createTarget(sender: WebContents): SessionContextTarget {
  return {
    ownerId: sender.id,
    isDestroyed: () => sender.isDestroyed(),
    send: (update: DesktopSessionEvent) => sender.send(SESSION_CONTEXT_EVENT_CHANNEL, update),
  };
}
