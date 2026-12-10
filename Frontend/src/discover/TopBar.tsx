import { CircleHelp, Leaf, Menu } from "lucide-react";
import { IconButton } from "@/ui";
import styles from "./style.module.css";

/** 顶栏：只留品牌与身份，搜索入口在内容纸面的标题下方。
    桌面端的收起/展开控件在轨道顶部（和轨道图标同形同位置）；
    那个控件在手机抽屉收起时看不见，所以窄屏另外在顶栏留一个抽屉入口。 */
export function TopBar({ sidebarId, sidebarOpen, onToggleSidebar }: {
  readonly sidebarId: string;
  readonly sidebarOpen: boolean;
  readonly onToggleSidebar: () => void;
}): React.JSX.Element {
  return <header className={styles.topbar}>
    <IconButton
      label={sidebarOpen ? "收起内容源" : "打开内容源"}
      icon={<Menu aria-hidden="true" />}
      size="icon"
      className={styles.topbarMenu}
      ariaExpanded={sidebarOpen}
      ariaControls={sidebarId}
      onClick={onToggleSidebar}
    />

    <span className={styles.wordmark}>
      <span className={styles.wordmarkMark} aria-hidden="true"><Leaf /></span>
      <span className={styles.wordmarkText}>Navo<span className={styles.wordmarkSuffix}> Discover</span></span>
    </span>

    <div className={styles.topbarEnd}>
      <IconButton label="帮助" icon={<CircleHelp aria-hidden="true" />} size="icon" />
      <span className={styles.profile} aria-hidden="true">N</span>
      <span className={styles.srOnly}>当前使用者</span>
    </div>
  </header>;
}
