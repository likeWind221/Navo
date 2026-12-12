import { useEffect, useRef, useState } from "react";
import { createChatThread, readChatMessages, streamChatTurn, type ChatMessage, type ChatModelChoice } from "../api/chat";
import { requestFailure, type ApiFailure } from "../api/api";

export function useChat() {
  const [threadId, setThreadId] = useState<string>();
  const [messages, setMessages] = useState<readonly ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [reading, setReading] = useState(false);
  const [nextHistoryPage, setNextHistoryPage] = useState<number | null>(null);
  const [notice, setNotice] = useState<"send-failed" | "history-failed" | "cancelled" | null>(null);
  const [sendFailure, setSendFailure] = useState<ApiFailure | null>(null);
  const [listRevision, setListRevision] = useState(0);
  const sendRequest = useRef<AbortController | null>(null);
  const readRequest = useRef<AbortController | null>(null);

  useEffect(() => () => {
    sendRequest.current?.abort();
    readRequest.current?.abort();
  }, []);

  function resetThread(id?: string): void {
    readRequest.current?.abort();
    readRequest.current = null;
    setReading(false);
    setThreadId(id);
    setMessages([]);
    setDraft("");
    setNotice(null);
    setNextHistoryPage(id === undefined ? null : 0);
  }

  async function read(id: string, page: number): Promise<void> {
    const controller = new AbortController();
    const { signal } = controller;
    readRequest.current = controller;
    setReading(true);
    setNotice(null);
    try {
      const result = await readChatMessages(id, page, signal);
      if (signal.aborted) return;
      setMessages(previous => page === 0 ? result.messages : [
        ...result.messages.filter(message => !previous.some(current => current.id === message.id)),
        ...previous,
      ]);
      setNextHistoryPage(result.hasMore ? page + 1 : null);
    } catch {
      if (!signal.aborted) setNotice("history-failed");
    } finally {
      if (readRequest.current === controller) {
        readRequest.current = null;
        setReading(false);
      }
    }
  }

  function selectThread(id: string): void {
    if (sendRequest.current || id === threadId) return;
    resetThread(id);
    void read(id, 0);
  }

  function loadHistory(): void {
    if (threadId === undefined || nextHistoryPage === null || readRequest.current || sendRequest.current) return;
    void read(threadId, nextHistoryPage);
  }

  async function send(choice: ChatModelChoice): Promise<void> {
    const prompt = draft.trim();
    if (!prompt || sendRequest.current || readRequest.current || nextHistoryPage === 0) return;

    const controller = new AbortController();
    const { signal } = controller;
    const id = crypto.randomUUID();
    const replyId = `reply:${id}`;
    sendRequest.current = controller;
    setDraft("");
    setSending(true);
    setNotice(null);
    setSendFailure(null);
    setMessages(previous => [...previous, { id, role: "user", text: prompt }, { id: replyId, role: "assistant", text: "" }]);
    let target = threadId;
    try {
      target ??= await createChatThread(prompt, signal);
      setThreadId(target);
      const result = await streamChatTurn(target, id, prompt, choice, signal, text => {
        setMessages(previous => previous.map(message => message.id === replyId
          ? { ...message, text: message.text + text }
          : message));
      });
      if (result === "cancelled") setNotice("cancelled");
    } catch (error) {
      setNotice(signal.aborted ? "cancelled" : "send-failed");
      if (!signal.aborted) {
        const failure = requestFailure(error);
        setSendFailure(failure);
        if (failure.code === "model-not-configured") {
          setDraft(prompt);
          setMessages(previous => previous.filter(message => message.id !== id && message.id !== replyId));
        }
      }
    } finally {
      if (target !== undefined) setListRevision(previous => previous + 1);
      sendRequest.current = null;
      setSending(false);
    }
  }

  return {
    threadId, messages, draft, sending, reading, nextHistoryPage, notice, sendFailure, listRevision,
    setDraft, loadHistory, selectThread, send,
    newChat: () => { if (!sendRequest.current) resetThread(); },
    stop: () => sendRequest.current?.abort(),
  };
}
