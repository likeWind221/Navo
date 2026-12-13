import { Message } from "./Message";
import { useEffect, useRef } from "react";
import { Button } from "@/ui";
import { Composer, type ChatSource } from "./Composer";
import type { useChat } from "./state";
import styles from "./style.module.css";

export function Chat({ hidden, chat, sources }: {
  readonly hidden: boolean;
  readonly chat: ReturnType<typeof useChat>;
  readonly sources: readonly ChatSource[];
}): React.JSX.Element {
  const transcript = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const previousStart = useRef<{ threadId: string | undefined; messageId: string | undefined }>(undefined);
  const { threadId, messages, draft, sending, reading, nextHistoryPage, notice, sendFailure } = chat;

  useEffect(() => {
    const previous = previousStart.current;
    const messageId = messages[0]?.id;
    previousStart.current = { threadId, messageId };
    const prepended = previous?.threadId === threadId && previous?.messageId && previous.messageId !== messageId;
    if (!hidden && !prepended && transcript.current && (following.current || previous?.threadId !== threadId || messages.at(-1)?.parts.length === 0)) {
      following.current = true;
      transcript.current.scrollTop = transcript.current.scrollHeight;
    }
  }, [hidden, messages, threadId]);

  return <main className={styles.chat} hidden={hidden} aria-label="Agent 聊天">
    <div ref={transcript} onScroll={({ currentTarget: area }) => {
      following.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48;
    }} className={styles.transcript} aria-label="对话消息" tabIndex={messages.length ? 0 : undefined}>
      {messages.length === 0 && !reading && notice === null ? <div className={styles.empty}>
        <h2>今天想找什么？</h2>
        <p>描述你感兴趣的主题，和 Agent 一起整理搜索关键词。</p>
      </div> : <div className={styles.messages}>
        {reading && <p className={styles.status} role="status">正在读取消息…</p>}
        {nextHistoryPage !== null && !reading && (nextHistoryPage > 0 || notice === "history-failed") && (
          <Button variant="ghost" size="sm" disabled={sending} onClick={chat.loadHistory}>
            {notice === "history-failed" ? "重试读取消息" : "加载更早的消息"}
          </Button>
        )}
        {notice === "history-failed" && <p className={styles.error} role="alert">读取会话消息失败。</p>}
        {messages.map(message => <Message key={message.id} message={message}
          streaming={sending && message === messages.at(-1)} />)}
        {sending && messages.at(-1)?.parts.length === 0 && <p role="status" className={styles.status}>
          {chat.status === "thinking" ? "思考中…" : "处理中…"}
        </p>}
        {notice === "cancelled" && <p className={styles.status} role="status">已停止生成。</p>}
        {notice === "send-failed" && <p className={styles.error} role="alert">
          {sendFailure?.message ?? "回复失败，请重试。"}
        </p>}
      </div>}
    </div>
    <Composer
      draft={draft}
      onDraftChange={chat.setDraft}
      sending={sending}
      reading={reading}
      exhausted={nextHistoryPage === 0}
      sources={sources}
      onSend={choice => void chat.send(choice)}
      onStop={chat.stop}
    />
  </main>;
}
