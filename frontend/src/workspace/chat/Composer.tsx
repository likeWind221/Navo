import { useState } from "react";
import type { SubmitEvent, KeyboardEvent, ReactNode } from "react";
import { Icon } from "../../ui/Icon";
import styles from "../style.module.css";

export function Composer({ onSubmit, busy, onCancel, value, onChange, inputId = "chat-input", disabled = false, disabledHint, placeholder = "输入你想探索的问题…", actions, cancelDisabled = false }: {
  readonly onSubmit: (text: string) => boolean;
  readonly busy: boolean;
  readonly onCancel: () => boolean;
  readonly value?: string;
  readonly onChange?: (value: string) => void;
  readonly inputId?: string;
  readonly disabled?: boolean;
  readonly disabledHint?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly actions?: ReactNode;
  readonly cancelDisabled?: boolean;
}): React.JSX.Element {
  const [internalDraft, setInternalDraft] = useState("");
  const draft = value ?? internalDraft;

  function updateDraft(next: string): void {
    if (value === undefined) setInternalDraft(next);
    onChange?.(next);
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (disabled || busy) return;
    const text = draft.trim();
    if (text.length === 0) return;
    if (onSubmit(text)) updateDraft("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form className={styles.composer} onSubmit={submit}>
      <label className={styles.srOnly} htmlFor={inputId}>消息草稿</label>
      <textarea id={inputId} value={draft} onChange={(event) => updateDraft(event.target.value)}
        onKeyDown={handleKeyDown} placeholder={placeholder} maxLength={8000}
        aria-describedby={`${inputId}-help`} rows={2} disabled={disabled && !busy} />
      <div className={styles.composerFooter}>
        <small id={`${inputId}-help`}>{busy ? "Agent 正在生成，可以继续编辑草稿" : disabled ? disabledHint ?? "当前不可发送" : "Enter 发送，Shift + Enter 换行"}</small>
        {actions}
        <button type={busy ? "button" : "submit"} onClick={busy ? onCancel : undefined}
          disabled={busy ? cancelDisabled : disabled || !draft.trim()} className={busy ? styles.stopButton : undefined}
          aria-label={busy ? "停止生成" : "发送消息"} title={busy ? "停止当前 Agent 回复" : "发送给 Agent"}>
          {busy ? <Icon name="stop" /> : <Icon name="arrow" />}
        </button>
      </div>
    </form>
  );
}
