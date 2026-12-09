import { createContext, useContext, useId, useMemo } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Tabs.module.css";

interface TabsState {
  readonly value: string;
  readonly select: (value: string) => void;
  readonly baseId: string;
}

const TabsContext = createContext<TabsState | null>(null);

function useTabsState(): TabsState {
  const state = useContext(TabsContext);
  if (state === null) throw new Error("Tabs 的子元素必须在 <Tabs> 内使用。");
  return state;
}

/** 分段控件式的 Tabs：值受控，键盘遵循 WAI-ARIA 的 tablist 交互。 */
export function Tabs({ value, onValueChange, className, children }: {
  readonly value: string;
  readonly onValueChange: (value: string) => void;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element {
  const baseId = useId();
  const state = useMemo(() => ({ value, select: onValueChange, baseId }), [value, onValueChange, baseId]);
  return <TabsContext.Provider value={state}>
    <div className={cx(styles.tabs, className)}>{children}</div>
  </TabsContext.Provider>;
}

/** Tab 键盘导航的纯函数部分：返回下一个应聚焦的索引，不处理键盘时不返回。 */
export function nextTabIndex(current: number, key: string, count: number): number | null {
  if (count === 0) return null;
  const last = count - 1;
  if (key === "Home") return 0;
  if (key === "End") return last;
  if (key === "ArrowRight") return current >= last ? 0 : current + 1;
  if (key === "ArrowLeft") return current <= 0 ? last : current - 1;
  return null;
}

export function TabsList({ label, className, children }: {
  readonly label: string;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element {
  const { select } = useTabsState();

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const triggers = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]:not(:disabled)")];
    const current = triggers.findIndex(trigger => trigger.getAttribute("aria-selected") === "true");
    const next = nextTabIndex(current, event.key, triggers.length);
    if (next === null) return;
    event.preventDefault();
    const target = triggers[next];
    if (target === undefined) return;
    target.focus();
    const value = target.dataset.value;
    if (value !== undefined) select(value);
  }

  return <div role="tablist" aria-label={label} className={cx(styles.list, className)} onKeyDown={handleKeyDown}>
    {children}
  </div>;
}

export function TabsTrigger({ value, className, children }: {
  readonly value: string;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element {
  const { value: active, select, baseId } = useTabsState();
  const selected = active === value;
  return <button
    type="button"
    role="tab"
    id={`${baseId}-tab-${value}`}
    aria-selected={selected}
    aria-controls={`${baseId}-panel-${value}`}
    tabIndex={selected ? 0 : -1}
    data-value={value}
    data-state={selected ? "active" : "inactive"}
    className={cx(styles.trigger, className)}
    onClick={() => select(value)}
  >{children}</button>;
}

export function TabsContent({ value, className, children }: {
  readonly value: string;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element | null {
  const { value: active, baseId } = useTabsState();
  if (active !== value) return null;
  return <div
    role="tabpanel"
    id={`${baseId}-panel-${value}`}
    aria-labelledby={`${baseId}-tab-${value}`}
    tabIndex={0}
    className={cx(styles.panel, className)}
  >{children}</div>;
}
