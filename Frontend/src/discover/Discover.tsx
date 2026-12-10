import { useEffect, useId, useRef, useState } from "react";
import { Database, Search } from "lucide-react";
import { Badge, Button, Card, Select, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui";
import { EntryCard } from "./Entry";
import { Sources } from "./Sources";
import { TopBar } from "./TopBar";
import { useFeed } from "./feed";
import { sortEntries, sortOptions, type SortKey } from "./sort";
import styles from "./style.module.css";

const suggestions = ["工作流", "视频创作", "知识管理"];

export function Discover(): React.JSX.Element {
  const [view, setView] = useState("results");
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

  // 抽屉打开时，Esc 等同于收起侧栏，避免手机上找不到关闭入口。
  useEffect(() => {
    if (!sidebarOpen) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  function selectView(next: string): void {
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
      keyword={input}
      onKeywordChange={setInput}
      onSubmit={submit}
      onClear={clearSearch}
      inputRef={search}
      sourceName={name}
    />

    <div className={styles.body}>
      <Sources
        id={sidebarId}
        name={name}
        open={sidebarOpen}
        onSelect={() => submit("")}
        onToggle={() => setSidebarOpen(open => !open)}
      />

      <main className={styles.main}>
        <div className={styles.inner}>
          <header className={styles.header}>
            <p className={styles.eyebrow}><span className={styles.eyebrowRule} aria-hidden="true" />内容源 · FEED</p>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{name}</h1>
              {example && <Badge variant="accent" size="md" className={styles.mode}>
                <span className={styles.pulse} aria-hidden="true" />示例模式
              </Badge>}
            </div>
            <p className={styles.lede}>从一个关键词开始，把值得回看的笔记留在本地。</p>
          </header>

          <div className={styles.suggestions} role="group" aria-label="试试这些关键词">
            <span className={styles.suggestLabel}>试试</span>
            {suggestions.map(value => <Button
              key={value}
              variant="outline"
              size="xs"
              onClick={() => submit(value)}
            >{value}</Button>)}
          </div>

          <Tabs value={view} onValueChange={selectView} className={styles.tabs}>
            <div className={styles.toolbar}>
              <TabsList label="浏览范围">
                <TabsTrigger value="results">搜索结果</TabsTrigger>
                <TabsTrigger value="cache"><Database aria-hidden="true" />本地缓存</TabsTrigger>
              </TabsList>
              <div className={styles.toolbarMeta}>
                <span className={styles.count} aria-live="polite">
                  {!isCache && query.keyword ? `“${query.keyword}” · ` : ""}
                  {snapshot && `${snapshot.entries.length} 条${example ? "示例" : ""}笔记`}
                </span>
                {entries.length > 1 && <Select
                  label="排序笔记"
                  value={sort}
                  options={sortOptions}
                  onValueChange={value => setSort(value as SortKey)}
                />}
              </div>
            </div>

            <TabsContent value={view} className={styles.results}>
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
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>

    {sidebarOpen && <button
      type="button"
      className={styles.scrim}
      aria-label="收起侧边栏"
      onClick={() => setSidebarOpen(false)}
    />}
  </div>;
}
