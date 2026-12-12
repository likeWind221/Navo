import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cx, IconButton, Tooltip } from "@/ui";
import mizhiMark from "../assets/mizhi-mark.png";
import styles from "./style.module.css";

export function TopBar({ sidebarId, sidebarOpen, onToggleSidebar }: {
  readonly sidebarId: string;
  readonly sidebarOpen: boolean;
  readonly onToggleSidebar: () => void;
}): React.JSX.Element {
  const toggleLabel = sidebarOpen ? "收起侧边栏" : "展开侧边栏";
  const ToggleIcon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;

  return <header className={styles.topbar} data-panel-open={sidebarOpen}>
    <Tooltip label={toggleLabel} side="right" className={styles.topbarToggle}>
      <IconButton
        label={toggleLabel}
        icon={<ToggleIcon aria-hidden="true" />}
        size="icon"
        className={cx(styles.roundIconButton, styles.topbarIcon)}
        ariaExpanded={sidebarOpen}
        ariaControls={sidebarId}
        onClick={onToggleSidebar}
      />
    </Tooltip>

    <span className={styles.wordmark} translate="no">
      <img className={styles.wordmarkMark} src={mizhiMark} alt="" width="30" height="30" />
      <span className={styles.wordmarkText}>觅知</span>
    </span>
  </header>;
}
