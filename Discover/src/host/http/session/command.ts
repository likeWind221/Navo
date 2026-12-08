import type { Context } from "../../../lifecycle.js";

import type { CommandEvent } from "../../../../shared/content.js";
import type { SessionCommandInput } from "../../../../shared/http/command.js";
import { createSessionId } from "../../../brand/index.js";
import { StreamEventQueue } from "../queue.js";

export function createSessionCommandHandler(ctx: Context) {
  return async function* sessionCommand(input: SessionCommandInput, signal: AbortSignal) {
    const events = new StreamEventQueue<CommandEvent>();
    const execution = ctx.commands.execute({
      sessionId: createSessionId(input.sessionId),
      commandId: input.commandId,
      name: input.name,
      args: input.args,
    }, event => events.push(event), signal).then(
      () => events.end(),
      error => events.fail(error),
    );
    try {
      for await (const event of events) yield event;
    } finally {
      await execution;
    }
  };
}
