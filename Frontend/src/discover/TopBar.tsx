import type { FormEvent, RefObject } from "react";
import { CircleHelp, Leaf, Menu, Search, X } from "lucide-react";
import { IconButton, Input } from "@/ui";
import { feedKeywordLimit } from "../api/feed.js";
import styles from "./style.module.css";

/** 顶栏：最左侧是侧边栏折叠键，中间是全局搜索，右侧收着帮助与身份。 */
export function TopBar({ sidebarId, sidebarOpen, onToggleSidebar, keyword, onKeywordChange, onSubmit, onClear, inputRef, sourceName }: {
  readonly sidebarId: string;
  readonly sidebarOpen: boolean;
  readonly onToggleSidebar: () => void;
  readonly keyword: string;
  readonly onKeywordChange: (value: string) => void;
  readonly onSubmit: (value: string) => void;
  readonly onClear: () => void;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly sourceName: string;
}): React.JSX.Element {
  function submitSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit(keyword);
  }

  return <header className={styles.topbar}>
    <div className={styles.topbarStart}>
      <IconButton
        label={sidebarOpen ? "收起侧边栏" : "展开侧边栏"}
        icon={<Menu aria-hidden="true" />}
        size="icon"
        ariaExpanded={sidebarOpen}
        ariaControls={sidebarId}
        onClick={onToggleSidebar}
      />
    </div>

    <span className={styles.wordmark}>
      <span className={styles.wordmarkMark} aria-hidden="true"><Leaf /></span>
      <span className={styles.wordmarkText}>Navo<span className={styles.wordmarkSuffix}> Discover</span></span>
    </span>

    <form className={styles.searchBar} role="search" onSubmit={submitSearch}>
      <Search className={styles.searchIcon} aria-hidden="true" />
      <Input
        ref={inputRef}
        type="search"
        variant="bare"
        size="md"
        className={styles.searchInput}
        aria-label={`搜索${sourceName}笔记`}
        placeholder="搜索关键词、主题或作者"
        maxLength={feedKeywordLimit}
        value={keyword}
        onChange={event => onKeywordChange(event.target.value)}
      />
      {keyword !== "" && <IconButton
        label="清空搜索"
        icon={<X aria-hidden="true" />}
        size="icon-sm"
        onClick={onClear}
      />}
      <IconButton
        label="搜索"
        icon={<Search aria-hidden="true" />}
        variant="primary"
        size="icon"
        type="submit"
        className={styles.searchSubmit}
      />
    </form>

    <div className={styles.topbarEnd}>
      <IconButton label="帮助" icon={<CircleHelp aria-hidden="true" />} size="icon" />
      <span className={styles.profile} aria-hidden="true">N</span>
      <span className={styles.srOnly}>当前使用者</span>
    </div>
  </header>;
}
