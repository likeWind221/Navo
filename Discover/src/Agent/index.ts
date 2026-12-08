import { randomUUID } from "node:crypto";

import type { Context } from "../lifecycle.js";

import { createMessageId, createStepId, createTurnId } from "../brand/index.js";
import type { SessionId, StepId, TurnId } from "../brand/index.js";
import type { CommandAnchor } from "../../shared/content.js";
import type { ErrorSource, Failure, TurnEndStatus } from "../session/types.js";
import type { SessionStore } from "../session/index.js";
import { resolveAgentRuntimeLimits, runWithModelRetries } from "./limits.js";
import { AgentInbox } from "./inbox.js";
import { TurnOutput } from "./output.js";
import { requestModel } from "./request.js";
import { prepareResponse } from "./response.js";
import { runtimeFailure, turnResult } from "./result.js";
import type { StepOutcome } from "./result.js";
import { createAgentStream, type AgentStep } from "./mastra.js";
import type {
  AgentRuntimeLimits,
  ResolvedRunTurnInput,
  RunTurnInput,
  TurnResult,
  TurnScope,
} from "./types.js";

declare module "../lifecycle.js" {
  interface Context {
    agentRuntime: AgentRuntime;
  }
}

export class AgentRuntime {
  private readonly streamAgent = createAgentStream();
  private readonly defaultLimits: AgentRuntimeLimits;
  private readonly inbox: AgentInbox;
  private readonly turns = new Map<SessionId, TurnState>();
  private readonly sessions: SessionStore;

  constructor(private readonly ctx: Context, limits: Partial<AgentRuntimeLimits> = {}) {
    this.defaultLimits = resolveAgentRuntimeLimits(limits);
    this.inbox = new AgentInbox();
    this.sessions = ctx.sessions;
  }

  async runTurn(input: RunTurnInput): Promise<TurnResult> {
    return this.inbox.send(input, () => this.executeTurn(input));
  }

  enqueueCommand(
    sessionId: SessionId,
    handle: () => Promise<void>,
    signal?: AbortSignal,
  ): Promise<void> {
    return this.inbox.sendCommand(sessionId, handle, signal);
  }

  get limits(): AgentRuntimeLimits {
    return this.defaultLimits;
  }

  commandAnchor(sessionId: SessionId): CommandAnchor {
    const state = this.turns.get(sessionId);
    if (state?.activeTurnId !== undefined) return { kind: "turn", turnId: state.activeTurnId };
    if (state?.lastTurnId !== undefined) return { kind: "turn", turnId: state.lastTurnId };
    return { kind: "session" };
  }

  private async executeTurn(input: RunTurnInput): Promise<TurnResult> {
    const limits = resolveAgentRuntimeLimits(this.defaultLimits, input.limits);
    const turnId = createTurnId(randomUUID());
    const signal = input.signal ?? new AbortController().signal;
    const scopedInput: ResolvedRunTurnInput = {
      ...input,
      toolNames: Object.freeze([...(input.toolNames ?? [])]),
    };
    const output = new TurnOutput({
      sessionId: input.sessionId,
      requestId: input.requestId ?? input.userMessage.id,
      turnId,
    }, input.onEvent);
    const turn: TurnScope = { input: scopedInput, output, turnId, signal, limits };
    let steps = 0;
    let result: TurnResult;
    this.beginTurn(input.sessionId, turnId);
    try {
      this.sessions.append({
        type: "turn-started",
        sessionId: input.sessionId,
        data: { turnId },
      });
      try {
        await output.start();
        this.sessions.append({
          type: "user-message",
          sessionId: input.sessionId,
          data: { message: input.userMessage },
        });
        result = await this.runModelSteps(turn, () => { steps += 1; });
      } catch (error: unknown) {
        const status: TurnEndStatus = signal.aborted ? "cancelled" : "failed";
        const failure = signal.aborted ? undefined : runtimeFailure(error);
        if (failure) this.appendError(input.sessionId, turnId, "runtime", failure);
        result = turnResult(status, turnId, steps, failure);
      }
      this.sessions.append({
        type: "turn-ended",
        sessionId: input.sessionId,
        data: { turnId, status: result.status },
      });
      await output.finish(result);
      return result;
    } finally {
      this.endTurn(input.sessionId, turnId);
    }
  }

  private beginTurn(sessionId: SessionId, turnId: TurnId): void {
    const state = this.turns.get(sessionId) ?? { activeTurnId: undefined, lastTurnId: undefined };
    state.activeTurnId = turnId;
    this.turns.set(sessionId, state);
  }

  private endTurn(sessionId: SessionId, turnId: TurnId): void {
    const state = this.turns.get(sessionId);
    if (!state || state.activeTurnId !== turnId) return;
    state.activeTurnId = undefined;
    state.lastTurnId = turnId;
  }

  private async runModelSteps(turn: TurnScope, onStep: () => void): Promise<TurnResult> {
    const { input, turnId, signal, limits } = turn;
    const { sessionId } = input;
    let steps = 0;
    let active: StepId | undefined;
    let outcome: StepOutcome | undefined;
    const save = (next: StepOutcome): void => { outcome = next; };
    const finishStep = async (): Promise<void> => {
      if (active === undefined) return;
      const stepId = active;
      active = undefined;
      if (signal.aborted) outcome = { status: "cancelled", stepId };
      if (outcome === undefined) {
        outcome = { status: "failed", stepId, failure: runtimeFailure("Agent step ended without a result."), failureSource: "runtime" };
      }
      if ("failure" in outcome) this.appendError(sessionId, turnId, outcome.failureSource, outcome.failure, stepId);
      this.sessions.append({ type: "step-ended", sessionId, data: { turnId, stepId, status: outcome.status } });
      await turn.output.endStep();
    };
    const next = async (): Promise<AgentStep> => {
      const stepId = createStepId(randomUUID());
      const messageId = createMessageId(randomUUID());
      active = stepId;
      outcome = undefined;
      steps += 1;
      onStep();
      this.sessions.append({ type: "step-started", sessionId, data: { turnId, stepId } });
      await turn.output.startStep(stepId, messageId);
      const response = await runWithModelRetries(signal, limits.maxModelRetries,
        () => requestModel(this.ctx, turn, stepId, messageId));
      if (response.kind === "completed") return prepareResponse(this.ctx, turn, stepId, response.value, save);
      if (response.kind === "cancelled") save({ status: "cancelled", stepId });
      else save({ status: "failed", stepId, failure: response.failure,
        failureSource: response.failure.code.startsWith("context-compaction") ? "runtime" : "llm" });
      return { calls: [] };
    };
    if (!signal.aborted) {
      try {
        const text = input.userMessage.content.flatMap(block => block.type === "text" ? [block.text] : []).join("\n");
        await this.streamAgent(input.model, text || "Continue.", signal, limits.maxSteps, next, finishStep,
          () => outcome?.status !== "continue");
      } finally {
        await finishStep();
      }
    }
    if (signal.aborted) return turnResult("cancelled", turnId, steps, undefined);
    if (outcome?.status === "continue") {
      const failure = { code: "max-steps-exceeded", message: `Turn reached its ${limits.maxSteps}-step limit.` };
      this.appendError(sessionId, turnId, "runtime", failure);
      return turnResult("blocked", turnId, steps, failure);
    }
    if (outcome === undefined) throw new Error("Agent ended without a step.");
    return turnResult(outcome.status, turnId, steps, "failure" in outcome ? outcome.failure : undefined);
  }

  private appendError(
    sessionId: RunTurnInput["sessionId"],
    turnId: TurnScope["turnId"],
    source: ErrorSource,
    failure: Failure,
    stepId?: StepId,
  ): void {
    this.sessions.append({
      type: "error",
      sessionId,
      data: {
        turnId,
        ...(stepId === undefined ? {} : { stepId }),
        source,
        failure,
      },
    });
  }
}

interface TurnState {
  activeTurnId: TurnId | undefined;
  lastTurnId: TurnId | undefined;
}
