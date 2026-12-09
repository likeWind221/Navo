import { useId, useState } from "react";
import { ChevronRight, Layers, Leaf } from "lucide-react";
import styles from "./style.module.css";

export function Sources({ name, onSelect }: { name: string; onSelect: () => void }): React.JSX.Element {
  const [expanded, setExpanded] = useState(() => !window.matchMedia("(max-width: 760px)").matches);
  const panelId = useId();

  return <aside className={styles.sidebar} aria-label="内容导航">
    <div className={styles.rail}>
      <span className={styles.brand} role="img" aria-label="觅知"><Leaf aria-hidden="true" /></span>
      <button
        type="button"
        className={styles.railTrigger}
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded(value => !value)}
      >
        <Layers aria-hidden="true" />
        <span>内容源</span>
        <span className={styles.railCaret} data-open={expanded} aria-hidden="true"><ChevronRight /></span>
      </button>
      <span className={styles.railFoot} aria-hidden="true">F1</span>
    </div>

    <div id={panelId} className={styles.panel} hidden={!expanded}>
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
  </aside>;
}
