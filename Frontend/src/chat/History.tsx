import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Plus } from "lucide-react";
import { Button } from "@/ui";
import { listChatThreads, type ChatThread } from "../api/chat";
import type { useChat } from "./state";
import styles from "./style.module.css";

export function History({ open, chat, onNavigate }: {
  readonly open: boolean;
  readonly chat: ReturnType<typeof useChat>;
  readonly onNavigate: () => void;
}): React.JSX.Element {
  const [threads, setThreads] = useState<ChatThread[]>();
  const [nextPage, setNextPage] = useState<number | null>(0);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);

  const load = useCallback((page: number) => {
    if (request.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    void listChatThreads(page, signal).then(result => {
      if (signal.aborted) return;
      setThreads(previous => page === 0 || previous === undefined ? result.threads : [
        ...previous,
        ...result.threads.filter(thread => !previous.some(existing => existing.id === thread.id)),
      ]);
      setNextPage(result.hasMore ? page + 1 : null);
      setFailed(false);
    }).catch(() => {
      if (!signal.aborted) {
        setFailed(true);
        setNextPage(page);
      }
    }).finally(() => {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    load(0);
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [open, chat.listRevision, load]);

  return <>
    <Button variant="outline" size="sm" icon={<Plus aria-hidden="true" />} disabled={chat.sending} onClick={() => {
      chat.newChat();
      onNavigate();
    }}>新对话</Button>
    <nav className={styles.history} aria-label="会话列表">
      {threads?.map(thread => <Button
        key={thread.id}
        className={styles.historyControl}
        variant="ghost"
        size="sm"
        icon={<MessageCircle aria-hidden="true" />}
        aria-current={thread.id === chat.threadId || undefined}
        disabled={chat.sending}
        onClick={() => {
          chat.selectThread(thread.id);
          onNavigate();
        }}
      ><span>{thread.title?.trim() || "未命名会话"}</span></Button>)}
      {!busy && !failed && threads?.length === 0 && <p className={styles.status}>暂无会话记录</p>}
    </nav>
    {(busy || (threads === undefined && !failed)) && <p className={styles.status} role="status">正在读取会话…</p>}
    {failed && <p className={styles.error} role="alert">读取会话列表失败。</p>}
    {nextPage !== null && !busy && (failed || threads !== undefined) && (
      <Button variant="ghost" size="sm" onClick={() => {
        if (request.current) return;
        setBusy(true);
        setFailed(false);
        load(nextPage);
      }}>{failed ? "重试" : "加载更多会话"}</Button>
    )}
  </>;
}
