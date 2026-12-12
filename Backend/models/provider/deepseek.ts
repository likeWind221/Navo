import { createDeepSeek } from "@ai-sdk/deepseek";
import { z } from "zod";

const baseUrl = "https://api.deepseek.com";
const responseSchema = z.object({
  data: z.array(z.object({
    id: z.string().trim().min(1).max(256),
    name: z.string().optional(),
    input_modalities: z.array(z.string()).optional(),
    output_modalities: z.array(z.string()).optional(),
    effort: z.object({
      supported_levels: z.array(z.string().trim().min(1).max(64)),
      default_level: z.string().optional(),
    }).nullish(),
  })),
});

async function discover(apiKey: string, signal: AbortSignal) {
  const response = await fetch(`${baseUrl}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` }, redirect: "error", signal,
  });
  if (!response.ok) throw new Error("Model discovery failed");
  return responseSchema.parse(await response.json()).data
    .filter(item => (!item.input_modalities || item.input_modalities.includes("text"))
      && (!item.output_modalities || item.output_modalities.includes("text")))
    .map(item => ({
      id: item.id,
      name: item.name,
      levels: item.effort?.supported_levels,
      defaultLevel: item.effort?.default_level,
    }));
}

function select(apiKey: string, id: string, effort?: string) {
  const native = effort === "low" || effort === "high" || effort === "max" ? effort : undefined;
  const model = createDeepSeek({
    apiKey,
    baseURL: baseUrl,
    fetch: (url, init) => {
      let body = init?.body;
      if (effort && !native && typeof body === "string") {
        body = JSON.stringify({ ...JSON.parse(body), reasoning_effort: effort });
      }
      return fetch(url, { ...init, body, redirect: "error" });
    },
  })(id);
  const thinking = { type: effort ? "enabled" as const : "disabled" as const };
  return { model, providerOptions: { deepseek: { thinking, ...(native && { reasoningEffort: native } as const) } } };
}

export const deepseek = {
  id: "deepseek",
  baseUrl,
  defaultModel: "deepseek-flash",
  descriptions: new Map([
    ["deepseek-flash", { name: "DeepSeek Flash", description: "日常对话，响应更快" }],
    ["deepseek-v4-pro", { name: "DeepSeek V4 Pro", description: "复杂检索与长文推理" }],
  ]),
  discover,
  select,
};
