import { useEffect, useRef } from "react";
import { ArrowUp, Square } from "lucide-react";
import { Button, IconButton } from "@/ui";
import { chatMessageLimit } from "../api/chat";
import type { useChat } from "./state";
import styles from "./style.module.css";

export function Chat({ hidden, showNewChat, chat }: {
  readonly hidden: boolean;
  readonly showNewChat: boolean;
  readonly chat: ReturnType<typeof useChat>;
}): React.JSX.Element {
  const transcript = useRef<HTMLDivElement>(null);
  const previousStart = useRef<{ threadId: string | undefined; messageId: string | undefined }>(undefined);
  const { threadId, messages, draft, sending, reading, nextHistoryPage, notice } = chat;

  useEffect(() => {
    const previous = previousStart.current;
    const messageId = messages[0]?.id;
    previousStart.current = { threadId, messageId };
    const prepended = previous?.threadId === threadId && previous?.messageId && previous.messageId !== messageId;
    if (!hidden && !prepended && transcript.current) {
      transcript.current.scrollTop = transcript.current.scrollHeight;
    }
  }, [hidden, messages, threadId]);

  return <main className={styles.chat} hidden={hidden} aria-labelledby="agent-chat-title">
    <header className={styles.header}>
      <h1 id="agent-chat-title">Agent 聊天</h1>
      {showNewChat && (threadId !== undefined || messages.length > 0) && (
        <Button variant="outline" size="sm" disabled={sending} onClick={chat.newChat}>新对话</Button>
      )}
    </header>
    <div ref={transcript} className={styles.transcript} aria-label="对话消息" tabIndex={messages.length ? 0 : undefined}>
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
        {messages.filter(message => message.text).map(message => <p
          key={message.id}
          className={message.role === "user" ? styles.prompt : styles.reply}
        >{message.text}</p>)}
        {sending && <p className={styles.status} role="status">Agent 正在回复…</p>}
        {notice === "cancelled" && <p className={styles.status} role="status">已停止生成。</p>}
        {notice === "send-failed" && <p className={styles.error} role="alert">回复失败，请检查本机 Host 和模型配置后重试。</p>}
      </div>}
    </div>
    <form className={styles.composer} onSubmit={event => {
      event.preventDefault();
      void chat.send();
    }}>
      <textarea
        className={styles.input}
        aria-label="消息"
        placeholder="输入消息…"
        rows={2}
        maxLength={chatMessageLimit}
        value={draft}
        onChange={event => chat.setDraft(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.currentTarget.form?.requestSubmit();
        }}
      />
      {sending
        ? <IconButton variant="primary" size="icon" label="停止生成" className={styles.action} icon={<Square aria-hidden="true" />} onClick={chat.stop} />
        : <IconButton variant="primary" size="icon" label="发送消息" className={styles.action} icon={<ArrowUp aria-hidden="true" />} type="submit" disabled={!draft.trim() || reading || nextHistoryPage === 0} />}
    </form>
  </main>;
}
