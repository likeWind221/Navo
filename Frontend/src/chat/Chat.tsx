import { useCatalog } from "./Catalog";
import { Message } from "./Message";
import { Post } from "../discover/Post";
import type { FeedEntryV1 } from "../api/feed";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/ui";
import { Composer, type ChatSource } from "./Composer";
import type { useChat } from "./state";
import styles from "./style.module.css";

export function Chat({ hidden, chat, sources, onSettings }: {
  readonly onSettings: () => void;
  readonly hidden: boolean;
  readonly chat: ReturnType<typeof useChat>;
  readonly sources: readonly ChatSource[];
}): React.JSX.Element {
  const { catalog, failed, ready } = useCatalog();
  const transcript = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const previousStart = useRef<{ threadId: string | undefined; messageId: string | undefined }>(undefined);
  const { threadId, messages, draft, sending, reading, nextHistoryPage, notice, sendFailure } = chat;

  const [post, setPost] = useState<{
    entry: FeedEntryV1; threadId: typeof threadId; trigger: HTMLButtonElement; top: number;
  }>();
  const restore = useRef<typeof post>(undefined);
  if (post && (hidden || post.threadId !== threadId)) setPost(undefined);

  const openPost = useCallback((entry: FeedEntryV1, trigger: HTMLButtonElement) => {
    following.current = false;
    setPost({ entry, threadId, trigger, top: transcript.current?.scrollTop ?? 0 });
  }, [threadId]);

  useLayoutEffect(() => {
    const previous = restore.current;
    restore.current = undefined;
    if (previous && !hidden && previous.threadId === threadId && transcript.current) {
      transcript.current.scrollTop = previous.top;
      previous.trigger.focus({ preventScroll: true });
    }
  }, [post, hidden, threadId]);

  useEffect(() => {
    if (post) return;
    const previous = previousStart.current;
    const messageId = messages[0]?.id;
    previousStart.current = { threadId, messageId };
    const prepended = previous?.threadId === threadId && previous?.messageId && previous.messageId !== messageId;
    if (!hidden && !prepended && transcript.current && (following.current || previous?.threadId !== threadId || messages.at(-1)?.parts.length === 0)) {
      following.current = true;
      transcript.current.scrollTop = transcript.current.scrollHeight;
    }
  }, [hidden, messages, threadId, post]);

  const empty = messages.length === 0 && !reading && notice === null;
  const setup = !ready && (catalog || failed) && <div className={styles.setup}>
    <p>{failed ? "无法加载模型列表，请重试。" : "接入模型后即可发送消息，已有对话仍可查看。"}</p>
    <Button onClick={onSettings}>配置模型</Button>
  </div>;

  return <>
    {post && <main className={styles.chat} aria-label="推荐帖子">
      <Post entry={post.entry} onBack={() => {
        restore.current = post;
        setPost(undefined);
      }} />
    </main>}
    <main className={styles.chat} hidden={hidden || !!post} aria-label="Agent 聊天">
      <div ref={transcript} onScroll={({ currentTarget: area }) => {
        if (post) return;
        following.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48;
      }} className={styles.transcript} aria-label="对话消息" tabIndex={messages.length ? 0 : undefined}>
        {empty ? <div className={styles.empty}>
          <h2>{setup ? "开始聊天前，先接入模型" : "今天想找什么？"}</h2>
          {setup || <p>描述你感兴趣的主题，和 Agent 一起整理搜索关键词。</p>}
        </div> : <div className={styles.messages}>
          {reading && <p className={styles.status} role="status">正在读取消息…</p>}
          {nextHistoryPage !== null && !reading && (nextHistoryPage > 0 || notice === "history-failed") && (
            <Button variant="ghost" size="sm" disabled={sending} onClick={chat.loadHistory}>
              {notice === "history-failed" ? "重试读取消息" : "加载更早的消息"}
            </Button>
          )}
          {notice === "history-failed" && <p className={styles.error} role="alert">读取会话消息失败。</p>}
          {messages.map((message, index) => <Message previous={messages[index - 2]} key={message.id} message={message} onOpen={openPost}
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
      {!empty && setup}
      <Composer
        draft={draft}
        onDraftChange={chat.setDraft}
        sending={sending}
        reading={reading}
        exhausted={nextHistoryPage === 0}
        sources={sources}
        onSend={(choice, source) => void chat.send(choice, source)}
        onStop={chat.stop}
      />
    </main>
  </>;
}
