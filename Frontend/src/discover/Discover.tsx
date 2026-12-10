import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Database, Search, X } from "lucide-react";
import { Button, Card, Input, Select, Skeleton, Tooltip } from "@/ui";
import { feedKeywordLimit } from "../api/feed.js";
import { EntryCard } from "./Entry";
import { Sources } from "./Sources";
import { TopBar } from "./TopBar";
import { useFeed } from "./feed";
import { sortEntries, sortOptions, type SortKey } from "./sort";
import styles from "./style.module.css";

type View = "results" | "cache";

/** 来源标识：自绘的“笔记卡片”简化标，不引入任何第三方素材。 */
function SourceMark(): React.JSX.Element {
  return <span className={styles.sourceLogo} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none">
      <rect x="4.85" y="4.85" width="14.3" height="14.3" rx="3.4" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.6 9.4h6.8M8.6 12.4h6.8M8.6 15.4h4.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  </span>;
}

export function Discover(): React.JSX.Element {
  const [view, setView] = useState<View>("results");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({ keyword: "" });
  const [cache, setCache] = useState<{ cache: true } | null>(null);
  const [sort, setSort] = useState<SortKey>("newest");
  const [sidebarOpen, setSidebarOpen] = useState(() => !window.matchMedia("(max-width: 760px)").matches);
  const search = useRef<HTMLInputElement>(null);
  const sidebarId = useId();
  const results = useFeed(query);
  const cached = useFeed(cache);
  const isCache = view === "cache";
  const active = isCache ? cached : results;
  const snapshot = active.type === "ready" ? active.snapshot : undefined;
  const source = snapshot?.source ?? (results.type === "ready" ? results.snapshot.source : undefined)
    ?? (cached.type === "ready" ? cached.snapshot.source : undefined);
  const name = source?.name ?? "小红书";
  const example = source?.mode !== "connected";
  const entries = snapshot === undefined ? [] : sortEntries(snapshot.entries, sort);
  const countText = snapshot === undefined
    ? ""
    : `${isCache ? "本地缓存" : "搜索结果"}：${snapshot.entries.length} 条${example ? "示例" : ""}笔记`;

  // 手机上侧栏是抽屉，Esc 等同于收起；桌面端的轨道一直可见，不需要抢 Esc
  // （否则关预览弹层时会顺带把侧栏也收起来）。
  useEffect(() => {
    if (!sidebarOpen || !window.matchMedia("(max-width: 760px)").matches) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  function selectView(next: View): void {
    if (next === "cache" && view !== "cache") setCache({ cache: true });
    setView(next);
  }

  function submit(value: string): void {
    setInput(value);
    setQuery({ keyword: value.trim() });
    selectView("results");
  }

  function clearSearch(): void {
    submit("");
    search.current?.focus();
  }

  return <div className={styles.shell}>
    <TopBar
      sidebarId={sidebarId}
      sidebarOpen={sidebarOpen}
      onToggleSidebar={() => setSidebarOpen(open => !open)}
    />

    <div className={styles.body}>
      <Sources
        id={sidebarId}
        name={name}
        open={sidebarOpen}
        example={example}
        onSelect={() => submit("")}
        onToggle={() => setSidebarOpen(open => !open)}
      />

      <main className={styles.main}>
        <div className={styles.inner}>
          {/* 头部只留来源标 + 大字标题 + 居中搜索；视图与排序降级到标题行右侧的轻量入口 */}
          <header className={styles.header}>
            <div className={styles.titleRow}>
              <div className={styles.brand}>
                <SourceMark />
                <h1 className={styles.title}>{name}</h1>
              </div>

              <div className={styles.utilities}>
                {entries.length > 1 && <Select
                  label="排序笔记"
                  value={sort}
                  options={sortOptions}
                  className={styles.sort}
                  onValueChange={value => setSort(value as SortKey)}
                />}
                <span className={styles.utilityLabel} data-on={isCache} aria-hidden="true">本地缓存</span>
                <Tooltip label={isCache ? "返回搜索结果" : "查看本地缓存"} side="bottom">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="本地缓存"
                    aria-pressed={isCache}
                    data-on={isCache || undefined}
                    className={styles.utilityButton}
                    icon={<Database aria-hidden="true" />}
                    onClick={() => selectView(isCache ? "results" : "cache")}
                  />
                </Tooltip>
              </div>
            </div>

            {/* 提交时以输入框里的实际内容为准：避免“刚打完就回车”读到上一帧的 state */}
            <form className={styles.search} role="search" onSubmit={event => {
              event.preventDefault();
              submit(search.current?.value ?? input);
            }}>
              <Input
                ref={search}
                type="search"
                variant="bare"
                size="md"
                className={styles.searchInput}
                aria-label={`搜索${name}笔记`}
                placeholder="搜索关键词、主题或作者"
                maxLength={feedKeywordLimit}
                value={input}
                onChange={event => setInput(event.target.value)}
              />
              {input !== "" && <Button
                variant="ghost"
                size="icon-sm"
                aria-label="清空搜索"
                className={styles.searchClear}
                icon={<X aria-hidden="true" />}
                onClick={clearSearch}
              />}
              <Button
                variant="primary"
                size="icon"
                type="submit"
                aria-label="搜索"
                className={styles.searchSubmit}
                icon={<ArrowRight aria-hidden="true" />}
              />
            </form>

            <p className={styles.srOnly} aria-live="polite">{countText}</p>
          </header>

          <section className={styles.results} aria-label={isCache ? "本地缓存" : "搜索结果"}>
            {active.type === "loading"
              ? <>
                  <div className={styles.grid} aria-hidden="true">
                    {Array.from({ length: 6 }, (_, index) => <Card key={index} className={styles.skeletonCard}>
                      <Skeleton className={styles.skeletonCover} />
                      <div className={styles.skeletonBody}>
                        <Skeleton shape="text" lines={3} />
                        <Skeleton width="45%" height={9} />
                      </div>
                    </Card>)}
                  </div>
                  <p className={styles.srOnly} role="status">{isCache ? "正在读取本地缓存…" : "正在搜索笔记…"}</p>
                </>
              : active.type === "failed"
                ? <div className={styles.empty}>
                    <div className={styles.emptyIcon} data-tone="danger" aria-hidden="true"><Database /></div>
                    <div className={styles.emptyText}>
                      <div className={styles.emptyTitle}>{isCache ? "本地缓存读取失败" : "搜索失败"}</div>
                      <p className={styles.alert} role="alert">{active.message}</p>
                    </div>
                    <div className={styles.emptyActions}>
                      {active.retryable && <Button
                        onClick={() => isCache ? setCache({ cache: true }) : setQuery({ ...query })}
                      >重试</Button>}
                      {!isCache && <Button variant="secondary" onClick={() => selectView("cache")}>查看本地缓存</Button>}
                    </div>
                  </div>
                : entries.length > 0
                  ? <div className={styles.grid}>
                      {entries.map((entry, index) => <EntryCard
                        key={entry.id}
                        entry={entry}
                        source={active.snapshot.source}
                        index={index}
                      />)}
                    </div>
                  : <div className={styles.empty}>
                      <div className={styles.emptyIcon} aria-hidden="true"><Search /></div>
                      <div className={styles.emptyText}>
                        <div className={styles.emptyTitle}>{isCache ? "还没有缓存笔记" : "没有找到匹配的笔记"}</div>
                        {!isCache && <p className={styles.emptyDescription}>换个关键词试试，或浏览已有的缓存示例。</p>}
                      </div>
                      {!isCache && <div className={styles.emptyActions}>
                        <Button variant="secondary" onClick={() => selectView("cache")}>查看本地缓存</Button>
                      </div>}
                    </div>}
          </section>
        </div>
      </main>
    </div>

    {sidebarOpen && <button
      type="button"
      className={styles.scrim}
      aria-label="关闭内容源抽屉"
      onClick={() => setSidebarOpen(false)}
    />}
  </div>;
}
