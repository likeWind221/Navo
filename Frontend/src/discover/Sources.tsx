import { Layers, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { IconButton, Tooltip } from "@/ui";
import styles from "./style.module.css";

/** 侧栏：常驻的窄图标轨道 + 可收起的来源面板。
    收起后只剩轨道，用轨道顶部的同一个按钮再展开；手机上整块变成抽屉。 */
export function Sources({ id, name, open, example, onSelect, onToggle }: {
  readonly id: string;
  readonly name: string;
  readonly open: boolean;
  readonly example: boolean;
  readonly onSelect: () => void;
  readonly onToggle: () => void;
}): React.JSX.Element {
  const toggleLabel = open ? "收起侧边栏" : "展开侧边栏";
  const panelId = `${id}-panel`;

  return <aside id={id} className={styles.sidebar} aria-label="内容源" data-open={open}>
    <div className={styles.rail}>
      <Tooltip label={toggleLabel} side="right">
        <IconButton
          label={toggleLabel}
          icon={open ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
          size="icon"
          className={styles.railToggle}
          ariaExpanded={open}
          ariaControls={panelId}
          onClick={onToggle}
        />
      </Tooltip>

      <span className={styles.railRule} aria-hidden="true" />

      <Tooltip label={example ? `${name} · 示例数据` : name} side="right">
        <button
          type="button"
          className={styles.railItem}
          aria-current="page"
          aria-label={example ? `${name}（示例数据）` : name}
          onClick={onSelect}
        >
          <Layers aria-hidden="true" />
          {example && <span className={styles.railDot} aria-hidden="true" />}
        </button>
      </Tooltip>
    </div>

    <div id={panelId} className={styles.panel} data-open={open} inert={!open}>
      <div className={styles.panelInner}>
        <p className={styles.panelTitle}>内容源</p>
        <nav aria-label="内容源列表">
          <button type="button" className={styles.source} aria-current="page" onClick={onSelect}>
            <span className={styles.sourceMark} aria-hidden="true">{name.slice(0, 1)}</span>
            <span className={styles.sourceText}>
              <span className={styles.sourceName}>{name}</span>
              <span className={styles.sourceMeta} aria-hidden="true">{example ? "示例数据" : "已连接"}</span>
            </span>
            <span className={styles.sourceActive} aria-hidden="true" />
          </button>
        </nav>
        <p className={styles.panelHint}>按关键词检索公开笔记，或翻看已经落在本地的缓存。</p>
      </div>
    </div>
  </aside>;
}
