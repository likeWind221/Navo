import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Icon } from "../ui/Icon";
import styles from "./navigation/style.module.css";

export type WorkspaceEntry = { id: string; title: string; kind: WorkspaceKind; content: ReactNode };

export type WorkspaceKind = "project" | "session";

export function WorkspaceShell({ children, entries, create, notice, openRequest, projectOnly = false, initialSection = projectOnly ? "project" : "session", footer, onActiveChange }: {
  children?: ReactNode;
  entries?: WorkspaceEntry[];
  create?: Partial<Record<WorkspaceKind, () => void>>;
  notice?: Partial<Record<WorkspaceKind, ReactNode>>;
  openRequest?: { readonly id: string } | null;
  projectOnly?: boolean;
  initialSection?: WorkspaceKind;
  footer?: ReactNode;
  onActiveChange?: (id: string | null) => void;
}): React.JSX.Element {
  const items = entries ?? [{ id: "current", title: "当前会话", kind: "session", content: children }];
  const [opened, setOpened] = useState<string[]>(() => items.slice(0, 1).map(item => item.id));
  const [active, setActive] = useState<string | null>(() => items[0]?.id ?? null);
  const [section, setSection] = useState<WorkspaceKind>(initialSection);
  const [expanded, setExpanded] = useState(() => !window.matchMedia("(max-width: 600px)").matches);
  const prefix = useId();
  const tabs = useRef<HTMLElement>(null);
  const onCreate = create?.[section];
  const sectionNotice = notice?.[section];

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 600px)");
    const collapse = (event: MediaQueryListEvent): void => { if (event.matches) setExpanded(false); };
    narrow.addEventListener("change", collapse);
    return () => narrow.removeEventListener("change", collapse);
  }, []);

  useEffect(() => {
    if (openRequest) open(openRequest.id);
  }, [openRequest]);

  useEffect(() => {
    const strip = tabs.current;
    if (strip === null) return;
    const markOverflow = (): void => {
      strip.dataset.overflowStart = String(strip.scrollLeft > 1);
      strip.dataset.overflowEnd = String(strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1);
    };
    strip.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
    markOverflow();
    strip.addEventListener("scroll", markOverflow, { passive: true });
    const resize = new ResizeObserver(markOverflow);
    resize.observe(strip);
    return () => {
      strip.removeEventListener("scroll", markOverflow);
      resize.disconnect();
    };
  }, [active, opened]);

  function open(id: string): void {
    setOpened(previous => previous.includes(id) ? previous : [...previous, id]);
    activate(id);
    if (window.matchMedia("(max-width: 600px)").matches) setExpanded(false);
  }

  function activate(id: string | null): void {
    setActive(id);
    onActiveChange?.(id);
  }

  function close(id: string): void {
    const index = opened.indexOf(id);
    const next = opened.filter(value => value !== id);
    setOpened(next);
    if (active === id) activate(next[Math.min(index, next.length - 1)] ?? null);
  }

  return <div className={styles.shell}>
    <header className={styles.header}>
      <button className={styles.brandButton} aria-label={expanded ? "收起侧栏" : "展开侧栏"} aria-expanded={expanded} aria-controls={`${prefix}-sidebar`} onClick={() => setExpanded(!expanded)}>
        <span className={styles.brand}>NAVO<span>.</span></span>
        <span className={styles.sidebarIcon} data-open={expanded}><Icon name="sidebar" /></span>
      </button>
      <nav ref={tabs} className={styles.tabs} aria-label="已打开的标签页">
        {opened.map(id => {
          const item = items.find(entry => entry.id === id);
          return item && <div key={id} className={styles.tab} data-active={active === id}>
            <button aria-current={active === id ? "page" : undefined} aria-controls={`${prefix}-${id}`} onClick={() => activate(id)} title={item.title}>
              <EntryIcon kind={item.kind} /><span>{item.title}</span>
            </button>
            <button aria-label={`关闭 ${item.title}`} onClick={() => close(id)}><Icon name="close" /></button>
          </div>;
        })}
      </nav>
    </header>
    <div className={styles.body}>
      <aside id={`${prefix}-sidebar`} className={styles.sidebar} data-open={expanded} aria-hidden={!expanded} inert={!expanded}>
        <div className={styles.inner}>
          {!projectOnly && <div className={styles.switch} data-section={section} aria-label="侧栏视图">
            <button aria-pressed={section === "project"} onClick={() => setSection("project")}>项目</button>
            <button aria-pressed={section === "session"} onClick={() => setSection("session")}>会话</button>
          </div>}
          <button className={styles.create} disabled={onCreate === undefined} title={onCreate === undefined ? projectOnly ? "请在桌面工作区创建项目" : "将在后续项目与会话接入中开放" : undefined} onClick={onCreate}><Icon name="plus" /><span key={section}>新增{section === "project" ? "项目" : "会话"}</span></button>
          <nav key={section} className={styles.list} aria-label={section === "project" ? "项目列表" : "会话列表"}>
            {items.filter(item => item.kind === section).map(item => <button key={item.id} className={styles.entry} title={item.title} aria-current={active === item.id ? "page" : undefined} onClick={() => open(item.id)}><EntryIcon kind={item.kind} /><span>{item.title}</span></button>)}
            {sectionNotice ?? (!items.some(item => item.kind === section) && <p className={styles.empty}>暂无{section === "project" ? "项目" : "会话"}</p>)}
          </nav>
          {!projectOnly && <button className={styles.settings} disabled title="设置功能尚未接入"><Icon name="settings" />设置</button>}
          {footer}
        </div>
      </aside>
      <main className={styles.main}>
        {items.filter(item => item.kind === "session" || opened.includes(item.id)).map(item => <section key={item.id} id={`${prefix}-${item.id}`} className={styles.panel} data-active={active === item.id} aria-label={item.title} aria-hidden={active !== item.id} inert={active !== item.id}>{item.content}</section>)}
        {!items.some(item => item.id === active) && <div className={styles.placeholder}>{(projectOnly && children) || (projectOnly ? "从侧栏打开一个项目" : "从侧栏打开一个项目或会话")}</div>}
      </main>
    </div>
  </div>;
}

function EntryIcon({ kind }: { kind: WorkspaceEntry["kind"] }): React.JSX.Element {
  return <span className={styles.entryIcon} data-kind={kind}><Icon name={kind === "project" ? "map" : "chat"} /></span>;
}
