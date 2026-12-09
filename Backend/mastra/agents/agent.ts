import { Agent, type AgentConfig } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { normalize } from "../tools/normalize.js";

export function createAssistant(model: AgentConfig["model"]) {
  return new Agent({
    id: "assistant",
    name: "Navo Assistant",
    instructions: "Help the user prepare a Discover search. When asked to normalize a search keyword, call the normalize tool and report its result.",
    durable: false,
    model,
    memory: new Memory(),
    tools: { normalize },
  });
}

export function configuredModel(): `${string}/${string}` {
  const model = process.env.NAVO_AGENT_MODEL?.trim() || "openai/gpt-6-luna";
  if (!/^[^/\s]+\/\S+$/.test(model)) {
    throw new Error("Set NAVO_AGENT_MODEL to a Mastra model in provider/model format.");
  }
  return model as `${string}/${string}`;
}
