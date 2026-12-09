import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { LibSQLStore } from "@mastra/libsql";

export function chatStorage(file = process.env.NAVO_CHAT_DB || join(homedir(), ".navo", "mastra", "chat.db")) {
  const path = resolve(file);
  mkdirSync(dirname(path), { recursive: true });
  return new LibSQLStore({ id: "navo-chat", url: pathToFileURL(path).href });
}
