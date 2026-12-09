import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Database, Search, X } from "lucide-react";
import { Badge } from "@/ui/shadcn/badge";
import { Button } from "@/ui/shadcn/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/ui/shadcn/empty";
import { Input } from "@/ui/shadcn/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/shadcn/tabs";
import { feedKeywordLimit } from "../../../Discover/shared/http/feed.js";
import { EntryCard } from "./Entry";
import { Sources } from "./Sources";
import { useFeed } from "./feed";
import styles from "./style.module.css";

const suggestions = ["工作流", "视频创作", "知识管理"];

export function Discover(): React.JSX.Element {
  const [view, setView] = useState("results");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({ keyword: "" });
  const [cache, setCache] = useState<{ cache: true } | null>(null);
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

  return <div className="flex min-h-full bg-background text-foreground">
    <Sources name={name} onSelect={() => submit("")} />
    <main className={styles.main}>
      <header className="mb-6 flex items-start justify-between gap-4">
        <h1 className="m-0 text-[clamp(1.9rem,3vw,2.7rem)] leading-tight font-semibold tracking-tight">{name}</h1>
        {example && <Badge variant="outline" className="gap-1.5 rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />示例模式
        </Badge>}
      </header>
      <form className="flex max-w-[730px] gap-2.5" role="search" onSubmit={submitSearch}>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input ref={search} className="h-11 rounded-lg bg-muted pr-10 pl-9" aria-label={`搜索${name}笔记`} placeholder="搜索关键词、主题或作者" maxLength={feedKeywordLimit} value={input} onChange={event => setInput(event.target.value)} />
          {input && <Button variant="ghost" size="icon-sm" className="absolute top-1/2 right-1.5 -translate-y-1/2" type="button" aria-label="清空搜索" onClick={clearSearch}><X aria-hidden="true" /></Button>}
        </div>
        <Button size="lg" className="h-11 rounded-lg" type="submit">搜索</Button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="试试这些关键词">
        {suggestions.map(value => <Button key={value} variant="outline" size="xs" className="rounded-full text-muted-foreground shadow-none" type="button" onClick={() => submit(value)}>{value}</Button>)}
      </div>
      <Tabs value={view} onValueChange={selectView} className="mt-6 gap-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border">
          <TabsList variant="line" aria-label="浏览范围" className="gap-4 px-0">
            <TabsTrigger value="results" className="after:bg-primary data-[state=active]:text-primary">搜索结果</TabsTrigger>
            <TabsTrigger value="cache" className="after:bg-primary data-[state=active]:text-primary"><Database aria-hidden="true" />本地缓存</TabsTrigger>
          </TabsList>
          <span className="text-xs break-all text-muted-foreground" aria-live="polite">
            {!isCache && query.keyword ? `“${query.keyword}” · ` : ""}
            {snapshot && `${snapshot.entries.length} 条${example ? "示例" : ""}笔记`}
          </span>
        </div>
        <TabsContent key={view} value={view}>
          {active.type === "loading" ? <p role="status" className="mt-5 text-sm text-muted-foreground">{isCache ? "正在读取本地缓存…" : "正在搜索笔记…"}</p>
            : active.type === "failed" ? <Empty className="mt-5 border border-border bg-muted">
                <EmptyHeader>
                  <EmptyTitle>{isCache ? "本地缓存读取失败" : "搜索失败"}</EmptyTitle>
                  <EmptyDescription role="alert">{active.message}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent className="flex-row justify-center">
                  {active.retryable && <Button type="button" onClick={() => isCache ? setCache({ cache: true }) : setQuery({ ...query })}>重试</Button>}
                  {!isCache && <Button type="button" variant="secondary" onClick={() => selectView("cache")}>查看本地缓存</Button>}
                </EmptyContent>
              </Empty>
            : active.snapshot.entries.length > 0
            ? <div className={styles.grid}>{active.snapshot.entries.map(entry => <EntryCard key={entry.id} entry={entry} source={active.snapshot.source} />)}</div>
            : <Empty className="mt-5 border border-border bg-muted">
                <EmptyHeader>
                  <EmptyMedia variant="icon" className="bg-secondary text-secondary-foreground"><Search aria-hidden="true" /></EmptyMedia>
                  <EmptyTitle>{isCache ? "还没有缓存笔记" : "没有找到匹配的笔记"}</EmptyTitle>
                  {!isCache && <EmptyDescription>换个关键词试试，或浏览已有的缓存示例。</EmptyDescription>}
                </EmptyHeader>
                {!isCache && <EmptyContent><Button type="button" variant="secondary" onClick={() => selectView("cache")}>查看本地缓存</Button></EmptyContent>}
              </Empty>}
        </TabsContent>
      </Tabs>
    </main>
  </div>;
}
