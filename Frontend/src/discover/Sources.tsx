import { Layers } from "lucide-react";
import styles from "./style.module.css";

/** 侧栏：rail 常驻，面板由顶栏的折叠键控制。手机上整块变成抽屉。 */
export function Sources({ id, name, open, onSelect, onToggle }: {
  readonly id: string;
  readonly name: string;
  readonly open: boolean;
  readonly onSelect: () => void;
  readonly onToggle: () => void;
}): React.JSX.Element {
  return <aside id={id} className={styles.sidebar} aria-label="内容源" data-open={open}>
    <div className={styles.sidebarInner}>
      <div className={styles.rail}>
        <button
          type="button"
          className={styles.railItem}
          aria-current="page"
          onClick={onToggle}
        >
          <Layers aria-hidden="true" />
          <span>内容源</span>
        </button>
        <span className={styles.railFoot} aria-hidden="true">F1</span>
      </div>

      <div className={styles.panel} hidden={!open}>
        <div className={styles.panelInner}>
          <p className={styles.panelTitle}>内容源</p>
          <nav aria-label="内容源列表">
            <button type="button" className={styles.source} aria-current="page" onClick={onSelect}>
              <span className={styles.sourceMark} aria-hidden="true">{name.slice(0, 1)}</span>
              <span className={styles.sourceText}>
                <span className={styles.sourceName}>{name}</span>
                <span className={styles.sourceMeta} aria-hidden="true">示例数据</span>
              </span>
              <span className={styles.sourceActive} aria-hidden="true" />
            </button>
          </nav>
          <p className={styles.panelHint}>按关键词检索公开笔记，或翻看已经落在本地的缓存。</p>
        </div>
      </div>
    </div>
  </aside>;
}
