import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps, ReactNode, SyntheticEvent } from "react";
import { cx } from "./cx";
import styles from "./Dialog.module.css";

type Phase = "closed" | "open" | "closing";

interface DialogState {
  readonly phase: Phase;
  readonly show: () => void;
  readonly hide: () => void;
  readonly settle: () => void;
}

const DialogContext = createContext<DialogState | null>(null);

function useDialogState(): DialogState {
  const state = useContext(DialogContext);
  if (state === null) throw new Error("Dialog 的子元素必须在 <Dialog> 内使用。");
  return state;
}

/** 读取当前的动效 token，让 JS 的关闭时机与 CSS 完全一致（减少动态效果时为 0）。 */
function tokenDuration(element: Element, token: string): number {
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(token));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function Dialog({ children }: { readonly children: ReactNode }): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>("closed");
  const show = useCallback(() => setPhase("open"), []);
  const hide = useCallback(() => setPhase(current => current === "open" ? "closing" : current), []);
  const settle = useCallback(() => setPhase("closed"), []);
  const state = useMemo(() => ({ phase, show, hide, settle }), [phase, show, hide, settle]);
  return <DialogContext.Provider value={state}>{children}</DialogContext.Provider>;
}

export function DialogTrigger({ className, children, ...props }: ComponentProps<"button">): React.JSX.Element {
  const { show } = useDialogState();
  return <button type="button" className={className} onClick={show} {...props}>{children}</button>;
}

export function DialogClose({ className, children, ...props }: ComponentProps<"button">): React.JSX.Element {
  const { hide } = useDialogState();
  return <button type="button" className={className} onClick={hide} {...props}>{children}</button>;
}

export function DialogContent({ className, labelledBy, describedBy, size = "md", children }: {
  readonly className?: string | undefined;
  readonly labelledBy?: string | undefined;
  readonly describedBy?: string | undefined;
  readonly size?: "sm" | "md" | "lg";
  readonly children: ReactNode;
}): React.JSX.Element {
  const { phase, hide, settle } = useDialogState();
  const ref = useRef<HTMLDialogElement>(null);

  // 原生 dialog 负责焦点陷阱、Esc 与惰性背景，这里只把 React 的 phase 映射到 open 状态。
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    if (phase === "closed" && element.open) element.close();
    if (phase !== "closed" && !element.open) element.showModal();
  }, [phase]);

  // 关闭动画播完再真正 close，避免弹层瞬间消失。
  useEffect(() => {
    const element = ref.current;
    if (element === null || phase !== "closing") return;
    const timer = window.setTimeout(settle, tokenDuration(element, "--dur-2"));
    return () => window.clearTimeout(timer);
  }, [phase, settle]);

  // 原生 dialog 的 ::backdrop 不产生事件：点击落在 dialog 自身时用坐标判断是否为外部点击。
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    function onClick(event: globalThis.MouseEvent): void {
      if (event.target !== element) return;
      const rect = element!.getBoundingClientRect();
      const outside = event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom;
      if (outside) hide();
    }
    element.addEventListener("click", onClick);
    return () => element.removeEventListener("click", onClick);
  }, [hide]);

  const cancel = useCallback((event: SyntheticEvent<HTMLDialogElement>): void => {
    event.preventDefault();
    hide();
  }, [hide]);

  return <dialog
    ref={ref}
    data-phase={phase}
    data-size={size}
    className={cx(styles.dialog, className)}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    onCancel={cancel}
    onClose={settle}
  >{children}</dialog>;
}
