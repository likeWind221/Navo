import { useEffect, useRef, type KeyboardEvent } from "react";
import { House, X } from "lucide-react";
import styles from "./style.module.css";

export function Tabs({ id, tabs, active, onSelect, onClose }: {
  readonly id: string;
  readonly tabs: readonly { readonly keyword: string }[];
  readonly active: string;
  readonly onSelect: (keyword: string) => void;
  readonly onClose: (keyword: string) => void;
}): React.JSX.Element {
  const selectedTab = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (restoreFocus.current) {
      selectedTab.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
    selectedTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active, tabs.length]);

  function close(keyword: string): void {
    restoreFocus.current = true;
    onClose(keyword);
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>): void {
    if (!(event.target instanceof HTMLButtonElement) || event.target.role !== "tab") return;
    if (event.key === "Delete" && active !== "") {
      event.preventDefault();
      close(active);
      return;
    }

    const index = tabs.findIndex(tab => tab.keyword === active);
    const destinations: Partial<Record<string, number>> = {
      ArrowUp: (index + tabs.length - 1) % tabs.length,
      ArrowDown: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    const tab = tabs[next];
    if (tab === undefined) return;
    event.preventDefault();
    onSelect(tab.keyword);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus({ preventScroll: true });
  }

  return <div
    className={styles.tabs}
    role="tablist"
    aria-label="小红书内容"
    aria-orientation="vertical"
    onKeyDown={navigate}
  >
    {tabs.map(({ keyword }, index) => <div
      key={keyword}
      role="presentation"
      className={styles.tab}
      data-active={keyword === active || undefined}
    >
      <button
        id={`${id}-${index}`}
        type="button"
        role="tab"
        ref={keyword === active ? selectedTab : undefined}
        className={styles.tabLabel}
        aria-controls={`${id}-panel`}
        aria-selected={keyword === active}
        tabIndex={keyword === active ? 0 : -1}
        title={keyword || undefined}
        onClick={() => onSelect(keyword)}
      >
        {keyword === "" && <House size={15} aria-hidden="true" />}
        <span className={styles.tabText}>{keyword || "首页"}</span>
      </button>
      {keyword !== "" && <button
        type="button"
        className={styles.tabClose}
        aria-label={`关闭「${keyword}」标签页`}
        onClick={() => close(keyword)}
      ><X aria-hidden="true" size={14} /></button>}
    </div>)}
  </div>;
}
