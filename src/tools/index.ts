import { Service } from "cordis";
import type { Context } from "cordis";

import type { SessionId, ToolCallId } from "../brand/index.js";
import type {
  JsonObject,
  JsonValue,
  TextContentBlock,
  ToolCallContentBlock,
  ToolSchema,
} from "../llm/types.js";
import { ToolExecutionError, ToolServiceError } from "./errors.js";
import { parseToolArguments, snapshotParameters } from "./schema.js";
import type {
  ToolDefinition,
  ToolExecutionFailure,
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutionSuccess,
  ToolFailure,
  ToolOutput,
  ToolRegistration,
} from "./types.js";

export type {
  ToolDefinition,
  ToolExecutionContext,
  ToolExecutionFailure,
  ToolExecutionOptions,
  ToolExecutionResult,
  ToolExecutionSuccess,
  ToolFailure,
  ToolFailureCode,
  ToolOutput,
  ToolRegistration,
} from "./types.js";
export {
  ToolExecutionError,
  ToolServiceError,
  isToolExecutionError,
  isToolServiceError,
} from "./errors.js";
export type { ToolServiceErrorCode } from "./errors.js";

declare module "cordis" {
  interface Context {
    tools: ToolService;
  }
}

/** Provider-independent tool registry and sequential execution boundary. */
export class ToolService extends Service {
  private readonly tools = new Map<string, RegisteredTool>();

  constructor(ctx: Context) {
    super(ctx, "tools");
  }

  register(definition: ToolDefinition): ToolRegistration {
    const registered = snapshotDefinition(definition);
    if (this.tools.has(registered.schema.name)) {
      throw new ToolServiceError(
        "tool-already-registered",
        `Tool '${registered.schema.name}' is already registered.`,
      );
    }

    this.tools.set(registered.schema.name, registered);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      if (this.tools.get(registered.schema.name) === registered) {
        this.tools.delete(registered.schema.name);
      }
    };
  }

  schemas(
    allowedNames?: readonly string[],
    sessionId?: SessionId,
  ): readonly ToolSchema[] {
    const allowed = this.allowedNames(allowedNames);
    return Object.freeze(
      [...this.tools.entries()]
        .filter(([name]) => allowed === undefined || allowed.has(name))
        .map(([, tool]) => deepFreeze(structuredClone(presentedSchema(tool, sessionId)))),
    );
  }

  async execute(
    call: ToolCallContentBlock,
    signal: AbortSignal,
    options: ToolExecutionOptions = {},
  ): Promise<ToolExecutionResult> {
    if (signal.aborted) return cancelledResult(call.id);
    const tool = this.tools.get(call.name);
    const callable = options.allowedTools ?? [...this.tools.keys()];
    if (!tool || !callable.includes(call.name)) {
      return uncallableToolResult(call.id, call.name, tool !== undefined, callable);
    }

    const parsed = parseToolArguments(call, tool.schema.parameters);
    if (parsed.kind === "failure") {
      return failureResult(call.id, parsed.failure);
    }

    const context = Object.freeze({
      callId: call.id,
      signal,
      ...(options.sessionId === undefined ? {} : { sessionId: options.sessionId }),
    });
    await options.onStarted?.();
    let output: ToolOutput;
    try {
      output = await tool.execute(parsed.arguments, context);
    } catch (error: unknown) {
      if (signal.aborted) {
        return cancelledResult(call.id);
      }
      return toolFailedResult(call.id, error);
    }

    try {
      return successResult(call.id, normalizeOutput(output));
    } catch (error: unknown) {
      return toolFailedResult(call.id, error);
    }
  }

  private allowedNames(names: readonly string[] | undefined): Set<string> | undefined {
    if (names === undefined) return undefined;
    const allowed = new Set(names);
    const unknown = [...allowed].filter((name) => !this.tools.has(name));
    if (unknown.length > 0) {
      throw new ToolServiceError(
        "unknown-tool-selection",
        `Unknown selected tool${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}.`,
      );
    }
    return allowed;
  }
}

interface RegisteredTool {
  readonly schema: ToolSchema;
  readonly parametersFor?: ToolDefinition["parametersFor"];
  readonly execute: ToolDefinition["execute"];
}

function presentedSchema(tool: RegisteredTool, sessionId: SessionId | undefined): ToolSchema {
  if (tool.parametersFor === undefined || sessionId === undefined) return tool.schema;
  try {
    return {
      ...tool.schema,
      parameters: snapshotParameters(tool.parametersFor(sessionId), tool.schema.name),
    };
  } catch {
    return tool.schema;
  }
}

function snapshotDefinition(definition: ToolDefinition): RegisteredTool {
  const name = definition.name;
  if (typeof name !== "string" || name.trim().length === 0) {
    throw invalidDefinition("Tool name must be a non-empty string.");
  }
  if (definition.description !== undefined
    && typeof definition.description !== "string") {
    throw invalidDefinition(`Tool '${name}' description must be a string.`);
  }
  if (typeof definition.execute !== "function") {
    throw invalidDefinition(`Tool '${name}' must provide an execute function.`);
  }

  const schema = deepFreeze({
    name,
    ...(definition.description === undefined
      ? {}
      : { description: definition.description }),
    parameters: snapshotParameters(definition.parameters, name),
  });
  return Object.freeze({
    schema,
    ...(definition.parametersFor === undefined ? {} : { parametersFor: definition.parametersFor }),
    execute: definition.execute,
  });
}

interface NormalizedOutput {
  readonly content: readonly TextContentBlock[];
  readonly artifact?: JsonValue;
  readonly endsTurn?: true;
}

function normalizeOutput(output: ToolOutput): NormalizedOutput {
  const detached = structuredClone(output);
  if (!isRecord(detached) || typeof detached.content !== "string") {
    throw new TypeError("Tool output must provide string content.");
  }
  return deepFreeze({
    content: [{ type: "text", text: detached.content }],
    ...(detached.artifact === undefined ? {} : { artifact: detached.artifact }),
    ...(detached.endsTurn === true ? { endsTurn: true as const } : {}),
  });
}

function successResult(
  callId: ToolCallId,
  output: NormalizedOutput,
): ToolExecutionSuccess {
  return deepFreeze({
    kind: "success",
    block: {
      type: "tool-result",
      toolCallId: callId,
      content: output.content,
      isError: false,
    },
    ...(output.artifact === undefined ? {} : { artifact: output.artifact }),
    ...(output.endsTurn === true ? { endsTurn: true as const } : {}),
  });
}

function failureResult(
  callId: ToolCallId,
  failure: ToolFailure,
): ToolExecutionFailure {
  const modelMessage = modelVisibleFailureMessage(failure);
  return deepFreeze({
    kind: "failure",
    block: {
      type: "tool-result",
      toolCallId: callId,
      content: [{ type: "text", text: `Error: ${modelMessage}` }],
      isError: true,
    },
    failure,
  });
}

function uncallableToolResult(
  callId: ToolCallId,
  name: string,
  registered: boolean,
  callable: readonly string[],
): ToolExecutionFailure {
  const quoted = JSON.stringify(name);
  const choices = callable.length === 0
    ? "No tools are callable in this Turn."
    : `Callable tools: ${callable.join(", ")}.`;
  return failureResult(callId, registered
    ? {
      code: "tool-not-allowed",
      message: `Tool ${quoted} is not allowed for this Turn. ${choices}`,
    }
    : {
      code: "unknown-tool",
      message: `Unknown tool ${quoted}: no tool with this name exists. ${choices}`
        + (callable.length === 0 ? "" : " Correct the tool name and call it again."),
    });
}

function cancelledResult(callId: ToolCallId): ToolExecutionFailure {
  return failureResult(callId, {
    code: "cancelled",
    message: "Tool call was cancelled.",
  });
}

function toolFailedResult(
  callId: ToolCallId,
  error: unknown,
): ToolExecutionFailure {
  const causes = errorCauses(error);
  return failureResult(callId, {
    code: "tool-failed",
    message: errorMessage(error),
    ...(error instanceof ToolExecutionError
      ? { modelMessage: error.modelMessage }
      : {}),
    ...(causes.length === 0 ? {} : { details: { causes } }),
  });
}

function errorCauses(error: unknown): JsonObject[] {
  const causes: JsonObject[] = [];
  const seen = new Set<unknown>([error]);
  let cause = error instanceof Error ? error.cause : undefined;
  while (cause instanceof Error && !seen.has(cause) && causes.length < 8) {
    seen.add(cause);
    const code = "code" in cause && typeof cause.code === "string" ? cause.code : undefined;
    causes.push({ name: cause.name, ...(code === undefined ? {} : { code }) });
    cause = cause.cause;
  }
  return causes;
}

function modelVisibleFailureMessage(failure: ToolFailure): string {
  if (failure.modelMessage !== undefined) {
    return failure.modelMessage;
  }
  if (failure.code !== "tool-failed") {
    return failure.message;
  }
  return "Tool execution failed unexpectedly. Check the arguments or try another approach.";
}

function invalidDefinition(message: string): ToolServiceError {
  return new ToolServiceError("invalid-tool-definition", message);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function deepFreeze<T>(value: T, seen = new Set<object>()): T {
  if (value === null || typeof value !== "object" || seen.has(value)) return value;
  seen.add(value);
  for (const child of Object.values(value)) deepFreeze(child, seen);
  return Object.freeze(value) as T;
}
