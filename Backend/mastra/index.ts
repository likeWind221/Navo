import { openDetailCache } from "../sources/cache.js";
import { hostIdentity } from "./identity.js";
import { identityRoute } from "./identityRoutes.js";
import { Mastra } from "@mastra/core";
import { chatRoutes } from "../chat/routes.js";
import { modelSettings } from "../models/index.js";
import { modelRoutes } from "../models/routes.js";
import { createSources } from "../sources/index.js";
import { sourceRoutes } from "../sources/routes.js";
import { createAssistant, configuredModel } from "./agents/agent.js";
import { chatStorage } from "./storage.js";

const sources = createSources(undefined, {
  cache: openDetailCache(),
  intervalMs: 3000,
  detailIntervalMs: 1500,
  jitterMs: 300,
  report: event => console.info("[sources]", event),
});
const models = modelSettings();
const stopIdentity = hostIdentity.start();

export const mastra = new Mastra({
  agents: { assistant: createAssistant(configuredModel) },
  storage: chatStorage(),
  server: {
    host: "127.0.0.1",
    apiRoutes: [identityRoute, ...chatRoutes(models.selection, sources), ...modelRoutes(models), ...sourceRoutes(sources)],
  },
});

let closing = false;

async function shutdown() {
  if (closing) return;
  closing = true;
  stopIdentity?.();
  await sources.close();
  process.exit(0);
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
