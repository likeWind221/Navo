import type { FeedEntryV1 } from "../api/feed";
import { memo, useState } from "react";
import { Brain, ChevronRight, Wrench } from "lucide-react";
import type { ChatMessage, ChatPart } from "../api/chat";
import { Markdown } from "./Markdown";
import styles from "./style.module.css";

function Thought({ text, active, label }: { text: string; active: boolean; label: string }) {
  const [expanded, setExpanded] = useState<boolean>();
  const open = expanded ?? active;
  return <section className={styles.process}>
    <button type="button" aria-expanded={open} onClick={() => setExpanded(!open)}>
      <Brain size={16} />{active ? "思考中" : label}<ChevronRight size={14} />
    </button>
    {open && <div className={styles.reason}><Markdown text={text} /></div>}
  </section>;
}

type Result = Extract<ChatPart, { type: "tool-result" }>;

export const Message = memo(function Message({ message, previous, streaming, onOpen }: {
  message: ChatMessage;
  previous: ChatMessage | undefined;
  streaming: boolean;
  onOpen: (entry: FeedEntryV1, trigger: HTMLButtonElement) => void;
}) {
  const { role, parts } = message;
  if (role === "user") return <p className={styles.prompt}>
    {parts.map(part => part.type === "text" ? part.text : "")}
  </p>;
  if (!parts.length) return null;
  const posts = new Map<string, Extract<ChatPart, { type: "post" }>>();
  for (const part of [...(previous?.parts ?? []), ...parts]) {
    if (part.type === "post" && part.ref) posts.set(part.ref, part);
  }
  const results = new Map<string, Result>();
  const calls = new Set<string>();
  for (const part of parts) {
    if (part.type === "tool-call") calls.add(part.id);
    if (part.type === "tool-result") results.set(part.id, part);
  }
  return <div className={styles.reply} aria-busy={streaming}>
    {parts.map((part, index) => {
      if (part.type === "post" || part.type === "text") {
        const last = parts[index - 1];
        if (last?.type === "post" || last?.type === "text") return null;
        const refs: Extract<ChatPart, { type: "post" }>[] = [];
        let text = "";
        for (let i = index; i < parts.length; i++) {
          const item = parts[i]!;
          if (item.type === "text") text += item.text.replaceAll("\uE000", "");
          else if (item.type === "post") text += "\uE000" + (refs.push(item) - 1) + "\uE001";
          else break;
        }
        return <Markdown key={index} text={text} refs={refs} posts={posts} onOpen={onOpen} />;
      }
      if ("text" in part) {
        const label = part.type === "summary" ? "思考摘要" : part.elapsed === undefined ? "思考过程"
          : part.elapsed < 1000 ? "思考用时不足 1 秒" : `已思考 ${Math.round(part.elapsed / 1000)} 秒`;
        return <Thought key={index} text={part.text} label={label}
          active={streaming && index === parts.length - 1} />;
      }
      if (part.type === "tool-result" && calls.has(part.id)) return null;
      const result = results.get(part.id);
      return <details key={index} className={styles.process}>
        <summary><Wrench size={15} />{part.type === "tool-call" ? part.name : "工具结果"}
          <small>{result ? "已返回" : streaming ? "执行中" : "未返回"}</small><ChevronRight size={14} />
        </summary>
        {part.type === "tool-call" && <><strong>参数</strong><pre>{JSON.stringify(part.args, null, 2)}</pre></>}
        {result && <><strong>结果</strong><pre>{JSON.stringify(result.result, null, 2)}</pre></>}
      </details>;
    })}
  </div>;
});
