import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleHelp, Layers3, LogOut, MessageCircle, Settings as SettingsIcon, UserRound } from "lucide-react";
import { IconButton, Tooltip } from "@/ui";
import { Settings } from "./Settings";
import styles from "./style.module.css";

export function Sidebar({ id, open, chatSelected, example, onChat, onSources, children }: {
  readonly id: string;
  readonly open: boolean;
  readonly chatSelected: boolean;
  readonly example: boolean;
  readonly onChat: () => void;
  readonly onSources: () => void;
  readonly children: ReactNode;
}): React.JSX.Element {
  const panelId = useId();
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const profile = useRef<HTMLButtonElement>(null);
  const menuArea = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && menuArea.current?.contains(event.target)) return;
      setMenuOpen(false);
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      profile.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function closeMenu(): void {
    setMenuOpen(false);
    profile.current?.focus();
  }

  function openSettings(): void {
    setMenuOpen(false);
    setSettingsOpen(true);
  }

  function changeSettings(open: boolean): void {
    setSettingsOpen(open);
    if (!open) profile.current?.focus();
  }

  return <aside id={id} className={styles.sidebar} aria-label="侧边栏" data-open={open}>
    <nav className={styles.rail} aria-label="工作区">
      <Tooltip label="Chat" side="right">
        <IconButton
          label="Chat"
          size="icon"
          className={styles.railItem}
          icon={<MessageCircle aria-hidden="true" />}
          ariaExpanded={open && chatSelected}
          ariaControls={panelId}
          ariaCurrent={chatSelected ? "page" : undefined}
          onClick={onChat}
        />
      </Tooltip>
      <Tooltip label="内容源" side="right">
        <IconButton
          label="内容源"
          size="icon"
          className={styles.railItem}
          icon={<>
            <Layers3 aria-hidden="true" />
            {example && <span className={styles.railDot} aria-hidden="true" />}
          </>}
          ariaExpanded={open && !chatSelected}
          ariaControls={panelId}
          ariaCurrent={chatSelected ? undefined : "page"}
          onClick={onSources}
        />
      </Tooltip>
      <div className={styles.railFooter}>
        <div ref={menuArea} className={styles.profileMenuArea}>
          <button
            ref={profile}
            type="button"
            className={styles.profile}
            aria-label="当前使用者"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen(value => !value)}
          >N</button>
          {menuOpen && <div id={menuId} className={styles.profileMenu} role="menu" aria-label="使用者菜单">
            <div className={styles.profileMenuHeader}>
              <span className={styles.menuAvatar} aria-hidden="true">N</span>
              <span className={styles.profileName}>当前使用者</span>
            </div>
            <button type="button" role="menuitem" className={styles.profileMenuItem} onClick={closeMenu}>
              <UserRound aria-hidden="true" />
              <span>个人资料</span>
            </button>
            <button type="button" role="menuitem" className={styles.profileMenuItem} onClick={openSettings}>
              <SettingsIcon aria-hidden="true" />
              <span>设置</span>
            </button>
            <div className={styles.profileMenuDivider} role="separator" />
            <button type="button" role="menuitem" className={styles.profileMenuItem} onClick={closeMenu}>
              <CircleHelp aria-hidden="true" />
              <span>帮助</span>
            </button>
            <button type="button" role="menuitem" className={styles.profileMenuItem} onClick={closeMenu}>
              <LogOut aria-hidden="true" />
              <span>退出登录</span>
            </button>
          </div>}
        </div>
      </div>
    </nav>
    <Settings open={settingsOpen} onOpenChange={changeSettings} />
    <div id={panelId} className={styles.panel} data-open={open} inert={!open}>
      <div className={styles.panelInner}>
        <p className={styles.panelTitle}>{chatSelected ? "会话记录" : "内容源"}</p>
        {children}
      </div>
    </div>
  </aside>;
}
