import { useId, type ReactNode } from "react";
import { Layers3, MessageCircle } from "lucide-react";
import { IconButton, Tooltip } from "@/ui";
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
    </nav>
    <div id={panelId} className={styles.panel} data-open={open} inert={!open}>
      <div className={styles.panelInner}>
        <p className={styles.panelTitle}>{chatSelected ? "会话记录" : "内容源"}</p>
        {children}
      </div>
    </div>
  </aside>;
}
