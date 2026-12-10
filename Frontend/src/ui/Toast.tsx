import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Toast.module.css";

export type ToastTone = "default" | "success" | "danger";

export interface ToastOptions {
  readonly tone?: ToastTone;
  /** 毫秒；默认 3200 */
  readonly duration?: number;
}

interface ToastItem {
  readonly id: number;
  readonly message: string;
  readonly tone: ToastTone;
}

interface ToastApi {
  readonly toast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** 全局轻提示：底部居中、自动消失，不抢焦点，也不改变页面布局。 */
export function ToastProvider({ children }: { readonly children: ReactNode }): React.JSX.Element {
  const [items, setItems] = useState<readonly ToastItem[]>([]);
  const sequence = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);

  // 弹层用 showModal 会进入 top layer，普通 z-index 的提示会被压在遮罩下。
  // 把提示区做成 manual popover（同样在 top layer，但晚于 dialog 打开），才能永远可见。
  useEffect(() => {
    const element = viewport.current;
    if (element === null) return;
    const open = items.length > 0;
    if (open && !element.matches(":popover-open")) element.showPopover();
    if (!open && element.matches(":popover-open")) element.hidePopover();
  }, [items.length]);

  const dismiss = useCallback((id: number) => {
    setItems(current => current.filter(item => item.id !== id));
  }, []);

  const toast = useCallback((message: string, options?: ToastOptions) => {
    const id = ++sequence.current;
    setItems(current => [...current.slice(-2), { id, message, tone: options?.tone ?? "default" }]);
    window.setTimeout(() => dismiss(id), options?.duration ?? 3200);
  }, [dismiss]);

  const api = useMemo(() => ({ toast }), [toast]);

  return <ToastContext.Provider value={api}>
    {children}
    {createPortal(
      <div ref={viewport} popover="manual" className={styles.viewport} aria-live="polite" aria-atomic="false">
        {items.map(item => <div key={item.id} className={cx(styles.toast)} data-tone={item.tone} role="status">
          {item.message}
        </div>)}
      </div>,
      document.body,
    )}
  </ToastContext.Provider>;
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (api === null) throw new Error("useToast 必须在 <ToastProvider> 内使用。");
  return api;
}
