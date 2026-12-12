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

function tokenDuration(element: Element, token: string): number {
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(token));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function Dialog({ children, open, onOpenChange }: {
  readonly children: ReactNode;
  readonly open?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
}): React.JSX.Element {
  const [phase, setPhase] = useState<Phase>(open ? "open" : "closed");
  const [controlledOpen, setControlledOpen] = useState(open);
  if (open !== undefined && open !== controlledOpen) {
    setControlledOpen(open);
    setPhase(open ? "open" : "closing");
  }
  const show = useCallback(() => {
    setPhase("open");
    onOpenChange?.(true);
  }, [onOpenChange]);
  const hide = useCallback(() => {
    setPhase(current => current === "open" ? "closing" : current);
    onOpenChange?.(false);
  }, [onOpenChange]);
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

  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    if (phase === "closed" && element.open) element.close();
    if (phase !== "closed" && !element.open) element.showModal();
  }, [phase]);

  useEffect(() => {
    const element = ref.current;
    if (element === null || phase !== "closing") return;
    const timer = window.setTimeout(settle, tokenDuration(element, "--dur-2"));
    return () => window.clearTimeout(timer);
  }, [phase, settle]);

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
