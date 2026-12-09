import { Mastra } from "@mastra/core";
import { createAssistant, configuredModel } from "./agents/agent.js";
import { chatRoutes } from "./chat/routes.js";
import { chatStorage } from "./storage.js";

export const mastra = new Mastra({
  agents: { assistant: createAssistant(configuredModel) },
  storage: chatStorage(),
  server: { host: "127.0.0.1", apiRoutes: chatRoutes() },
});
