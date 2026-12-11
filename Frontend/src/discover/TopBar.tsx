import { CircleHelp, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { IconButton, Tooltip } from "@/ui";
import mizhiMark from "../assets/mizhi-mark.png";
import styles from "./style.module.css";

export function TopBar({ sidebarId, sidebarOpen, onToggleSidebar }: {
  readonly sidebarId: string;
  readonly sidebarOpen: boolean;
  readonly onToggleSidebar: () => void;
}): React.JSX.Element {
  const toggleLabel = sidebarOpen ? "收起侧边栏" : "展开侧边栏";
  const ToggleIcon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;

  return <header className={styles.topbar}>
    <Tooltip label={toggleLabel} side="right" className={styles.topbarToggle}>
      <IconButton
        label={toggleLabel}
        icon={<ToggleIcon aria-hidden="true" />}
        size="icon"
        className={styles.roundIconButton}
        ariaExpanded={sidebarOpen}
        ariaControls={sidebarId}
        onClick={onToggleSidebar}
      />
    </Tooltip>

    <span className={styles.wordmark} translate="no">
      <img className={styles.wordmarkMark} src={mizhiMark} alt="" width="30" height="30" />
      <span className={styles.wordmarkText}>觅知</span>
    </span>

    <div className={styles.topbarEnd}>
      <IconButton label="帮助" icon={<CircleHelp aria-hidden="true" />} size="icon" className={styles.roundIconButton} />
      <span className={styles.profile} aria-hidden="true">N</span>
      <span className={styles.srOnly}>当前使用者</span>
    </div>
  </header>;
}
