import { registerApiRoute, type ContextWithMastra } from "@mastra/core/server";
import { fromLocalPage } from "../mastra/origin.js";
import { InvalidChoice, modelChoice, modelFailure, modelInput, ModelNotConfigured, type modelSettings } from "./index.js";
import { ModelKeyStorageError } from "./secrets.js";

export function modelRoutes(settings: ReturnType<typeof modelSettings>) {
  return [
    // 查询提供商、模型、思考档位和本机配置状态。
    registerApiRoute("/navo/v1/settings/model/catalog", { method: "GET", handler: local(() => settings.catalog()) }),
    // 保存聊天框选中的厂商、模型和思考强度。
    registerApiRoute("/navo/v1/settings/model/choice", { method: "PUT", handler: local(async c => {
      if (!c.req.header("Content-Type")?.startsWith("application/json")) return invalidInput(c);
      const input = modelChoice.safeParse(await c.req.json().catch(() => null));
      return input.success ? settings.prefer(input.data) : invalidInput(c);
    }) }),
    // 读取模型配置状态。
    registerApiRoute("/navo/v1/settings/model", { method: "GET", handler: local(() => settings.status()) }),
    // 保存模型配置。
    registerApiRoute("/navo/v1/settings/model", { method: "PUT", handler: local(async c => {
      const input = await readInput(c);
      return input.success ? settings.save(input.data) : invalidInput(c);
    }) }),
    // 清除本机模型配置。
    registerApiRoute("/navo/v1/settings/model", { method: "DELETE", handler: local(() => settings.clear()) }),
    // 测试当前模型配置。
    registerApiRoute("/navo/v1/settings/model/test", { method: "POST", handler: local(async c => {
      const input = await readInput(c);
      if (!input.success) return invalidInput(c);
      const timeout = AbortSignal.timeout(15_000);
      try {
        const ok = await settings.test(input.data, AbortSignal.any([timeout, c.req.raw.signal]));
        if (ok) return { ok };
        return c.json({ code: "model-empty-response", message: "模型服务未返回完整回复。" }, 502);
      } catch (error) {
        if (timeout.aborted) return c.json({ code: "model-timeout", message: "模型服务连接测试超时。" }, 504);
        if (error instanceof InvalidChoice) return c.json(modelFailure(error), 400);
        if (error instanceof ModelKeyStorageError) return c.json(modelFailure(error), 500);
        return c.json(modelFailure(error), error instanceof ModelNotConfigured ? 400 : 502);
      }
    }) }),
  ];
}

function local(handler: (c: ContextWithMastra) => unknown | Promise<unknown>) {
  return async (c: ContextWithMastra) => {
    c.header("Cache-Control", "no-store");
    if (!fromLocalPage(c.req.raw)) {
      return c.json({ code: "forbidden-origin", message: "模型设置仅供当前 Navo 页面使用。" }, 403);
    }
    try {
      const result = await handler(c);
      return result instanceof Response ? result : c.json(result);
    } catch (error) {
      if (error instanceof InvalidChoice) return c.json(modelFailure(error), 400);
      if (error instanceof ModelNotConfigured) return c.json(modelFailure(error), 400);
      if (error instanceof ModelKeyStorageError) return c.json(modelFailure(error), 500);
      return c.json({ code: "model-storage-failed", message: "无法读写本机模型配置。" }, 500);
    }
  };
}

async function readInput(c: ContextWithMastra) {
  const json = c.req.header("Content-Type")?.split(";")[0]?.trim().toLowerCase() === "application/json";
  return modelInput.safeParse(json ? await c.req.json().catch(() => null) : null);
}

function invalidInput(c: ContextWithMastra) {
  return c.json({ code: "invalid-model-config", message: "请检查模型和 API Key 格式。" }, 400);
}
