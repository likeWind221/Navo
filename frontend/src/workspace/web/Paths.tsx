import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import styles from "../project/style.module.css";

type PathKind = "workspace" | "files" | "directory" | "replacement";
export type LocalPathPicker = (kind: PathKind) => Promise<readonly string[]>;

export function useLocalPaths() {
  const [kind, setKind] = useState<PathKind | null>(null);
  const pending = useRef<((paths: readonly string[]) => void) | null>(null);
  const pick = useCallback<LocalPathPicker>(kind => {
    if (pending.current !== null) return Promise.resolve([]);
    return new Promise(resolve => {
      pending.current = resolve;
      setKind(kind);
    });
  }, []);

  function finish(paths: readonly string[]): void {
    const resolve = pending.current;
    pending.current = null;
    setKind(null);
    resolve?.(paths);
  }

  return { pick, dialog: kind === null ? null : <LocalPaths kind={kind} onFinish={finish} /> };
}

const titles: Record<PathKind, string> = {
  workspace: "选择项目工作目录",
  directory: "选择资料目录",
  files: "选择资料文件",
  replacement: "选择替换文件",
};

function LocalPaths({ kind, onFinish }: { kind: PathKind; onFinish: (paths: readonly string[]) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [value, setValue] = useState("");
  const multiple = kind === "files";
  const paths = (multiple ? value.split(/\r?\n/) : [value]).map(path => path.trim()).filter(Boolean);

  useEffect(() => {
    const element = dialog.current;
    if (element !== null && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  function submit(event: FormEvent): void {
    event.preventDefault();
    if (paths.length) onFinish(paths);
  }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={id} onCancel={event => {
    event.preventDefault();
    onFinish([]);
  }}>
    <form className={styles.form} onSubmit={submit}>
      <h2 id={id}>{titles[kind]}</h2>
      <label className={styles.field}>
        <span>{multiple ? "本机绝对路径（每行一个）" : "本机绝对路径"}</span>
        {multiple ? <textarea autoFocus rows={4} value={value} onChange={event => setValue(event.target.value)} />
          : <input autoFocus value={value} onChange={event => setValue(event.target.value)} />}
      </label>
      <footer className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={() => onFinish([])}>取消</button>
        <button type="submit" className={styles.primary} disabled={paths.length === 0}>确定</button>
      </footer>
    </form>
  </dialog>;
}
