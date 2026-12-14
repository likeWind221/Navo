import type { Agent, MessageList } from "@mastra/core/agent";
import { postSchema } from "./references.js";
import { z } from "zod";

export type ChatPart = z.infer<typeof partSchema>;
type StoredContent = { parts?: unknown[]; content?: string; metadata?: Record<string, unknown> };

const partSchema = z.discriminatedUnion("type", [
  postSchema,
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("reasoning"), text: z.string().min(1) }),
  z.object({ type: z.literal("summary"), text: z.string() }),
  z.object({ type: z.literal("tool-call"), id: z.string(), name: z.string(), args: z.unknown() }),
  z.object({ type: z.literal("tool-result"), id: z.string(), name: z.string(), result: z.unknown() }),
]);
const transcript = z.array(partSchema).min(1);
const invocation = z.object({
  type: z.literal("tool-invocation"),
  toolInvocation: z.object({
    toolCallId: z.string(), toolName: z.string(), state: z.string(), args: z.unknown(), result: z.unknown().optional(),
  }),
});

export async function saveTranscript(agent: Agent, list: MessageList, parts: ChatPart[], checkpoint = false) {
  if (!parts.some(part => part.type !== "text")) return;
  const responses = list.get.response.db().filter(message => message.role === "assistant");
  if (responses.length !== 1) throw new Error("Expected one assistant response");
  const response = responses[0];
  const { id, content } = response;
  const memory = await agent.getMemory();
  const store = await memory?.storage.getStore("memory");
  if (!store) throw new Error("Chat storage unavailable");
  const saved = { ...content, metadata: { ...content.metadata, navoPartsV1: structuredClone(parts) } };
  if (checkpoint) {
    const input = list.get.input.db().filter(message => message.role === "user");
    await store.saveMessages({ messages: [...input, { ...response, content: saved }] });
    return;
  }
  const updated = await store.updateMessages({ messages: [{ id, content: saved }] });
  if (!updated.length) throw new Error("Assistant message missing");
}

export function visibleMessages(messages: {
  id: string;
  role: string;
  content: string | StoredContent;
}[]) {
  return messages.flatMap(({ id, role, content }) => {
    if (role !== "user" && role !== "assistant") return [];
    const parts = typeof content === "string"
      ? [{ type: "text" as const, text: content }]
      : visibleParts(content, role === "assistant");
    return parts.length ? [{ id, role, content: { parts } }] : [];
  });
}

function visibleParts(content: StoredContent, assistant: boolean) {
  if (assistant) {
    const saved = transcript.safeParse(content.metadata?.navoPartsV1);
    if (saved.success) return saved.data;
  }
  const parts: ChatPart[] = [];
  const results: ChatPart[] = [];
  for (const raw of content.parts ?? []) {
    if (raw && typeof raw === "object" && "type" in raw && raw.type === "step-start") {
      parts.push(...results.splice(0));
      continue;
    }
    const part = partSchema.safeParse(raw);
    if (part.success && part.data.type !== "reasoning" && (assistant || part.data.type === "text")) {
      parts.push(...results.splice(0), part.data);
      continue;
    }
    if (!assistant) continue;
    const tool = invocation.safeParse(raw);
    if (!tool.success) continue;
    const { toolCallId: id, toolName: name, state, args, result } = tool.data.toolInvocation;
    parts.push({ type: "tool-call", id, name, args });
    if (state === "result") results.push({ type: "tool-result", id, name, result });
  }
  parts.push(...results);
  if (!parts.some(part => part.type === "text") && content.content) {
    parts.push({ type: "text", text: content.content });
  }
  return parts;
}
