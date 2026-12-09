import { Mastra } from "@mastra/core";
import { chatRoutes } from "../chat/routes.js";
import { createSources } from "../sources/index.js";
import { sourceRoutes } from "../sources/routes.js";
import { createAssistant, configuredModel } from "./agents/agent.js";
import { chatStorage } from "./storage.js";

const sources = createSources();

export const mastra = new Mastra({
  agents: { assistant: createAssistant(configuredModel) },
  storage: chatStorage(),
  server: {
    host: "127.0.0.1",
    apiRoutes: [...chatRoutes(), ...sourceRoutes(sources)],
  },
});

let closing = false;

async function shutdown() {
  if (closing) return;
  closing = true;
  await sources.close();
  process.exit(0);
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
