import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Database, Search, X } from "lucide-react";
import { Badge, Button, Card, IconButton, Input, Select, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, Tooltip } from "@/ui";
import { feedKeywordLimit, type FeedEntryV1 } from "../api/feed.js";
import { EntryCard } from "./Entry";
import { Sources } from "./Sources";
import { useFeed } from "./feed";
import styles from "./style.module.css";

const suggestions = ["工作流", "视频创作", "知识管理"];

const sortOptions = [
  { value: "newest", label: "最新优先" },
  { value: "oldest", label: "最早优先" },
  { value: "author", label: "按作者" },
] as const;

type SortKey = (typeof sortOptions)[number]["value"];

function sortEntries(entries: readonly FeedEntryV1[], key: SortKey): readonly FeedEntryV1[] {
  if (key === "author") return [...entries].sort((left, right) => left.author.localeCompare(right.author, "zh-CN"));
  const direction = key === "newest" ? -1 : 1;
  return [...entries].sort((left, right) => left.date.localeCompare(right.date) * direction);
}

export function Discover(): React.JSX.Element {
  const [view, setView] = useState("results");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({ keyword: "" });
  const [cache, setCache] = useState<{ cache: true } | null>(null);
  const [sort, setSort] = useState<SortKey>("newest");
  const search = useRef<HTMLInputElement>(null);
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

  function selectView(next: string): void {
    if (next === "cache" && view !== "cache") setCache({ cache: true });
    setView(next);
  }

  function submit(value: string): void {
    setInput(value);
    setQuery({ keyword: value.trim() });
    selectView("results");
  }

  function submitSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit(input);
  }

  function clearSearch(): void {
    submit("");
    search.current?.focus();
  }

  return <div className={styles.shell}>
    <Sources name={name} onSelect={() => submit("")} />

    <main className={styles.main}>
      <div className={styles.glow} aria-hidden="true" />
      <div className={styles.inner}>
        <header className={styles.header}>
          <p className={styles.eyebrow}><span className={styles.eyebrowRule} aria-hidden="true" />内容源 · FEED</p>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{name}</h1>
            {example && <Badge variant="warning" size="md" className={styles.mode}>
              <span className={styles.pulse} aria-hidden="true" />示例模式
            </Badge>}
          </div>
          <p className={styles.lede}>从一个关键词开始，把值得回看的笔记留在本地。</p>
        </header>

        <form className={styles.search} role="search" onSubmit={submitSearch}>
          <div className={styles.field}>
            <Search className={styles.fieldIcon} aria-hidden="true" />
            <Input
              ref={search}
              variant="bare"
              size="lg"
              className={styles.fieldInput}
              aria-label={`搜索${name}笔记`}
              placeholder="搜索关键词、主题或作者"
              maxLength={feedKeywordLimit}
              value={input}
              onChange={event => setInput(event.target.value)}
            />
            {input && <Tooltip label="清空搜索">
              <IconButton
                label="清空搜索"
                icon={<X aria-hidden="true" />}
                variant="ghost"
                size="icon-sm"
                className={styles.clear}
                onClick={clearSearch}
              />
            </Tooltip>}
          </div>
          <Button size="lg" type="submit" className={styles.submit} icon={<ArrowRight aria-hidden="true" />}>搜索</Button>
        </form>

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
  </div>;
}
