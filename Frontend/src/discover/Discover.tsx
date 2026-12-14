import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Database, RefreshCw, Search, X } from "lucide-react";
import { Button, Card, IconButton, Input, Select, Skeleton, Tooltip } from "@/ui";
import { feedKeywordLimit, type FeedEntryV1, type FeedRequest } from "../api/feed.js";
import sourceLogo from "../assets/xiaohongshu.png";
import { Chat } from "../chat/Chat";
import type { ChatSource } from "../chat/Composer";
import { History } from "../chat/History";
import { useChat } from "../chat/state";
import { Post } from "./Post";
import { useSyncExternalStore } from "react";
import { chatAccess, listenHost } from "../api/hostIdentity";
import { useAccountSession } from "./Auth";
import { EntryCard } from "./Entry";
import { Guide, firstVisit, rememberVisit } from "./Guide";
import { Settings } from "./Settings";
import { Sidebar } from "./Sidebar";
import { Sources, upcomingSources } from "./Sources";
import { Tabs } from "./Tabs";
import { TopBar } from "./TopBar";
import { useFeed } from "./feed";
import { sortEntries, sortOptions, type SortKey } from "./sort";
import { useSourceSession, useSourceTabs } from "./state";
import styles from "./style.module.css";

type View = "results" | "cache";
const integration = import.meta.env.MODE === "integration";
const mobileSidebarQuery = "(max-width: 760px)";
const feedLabels = {
  recommendations: {
    title: "首页推荐",
    loading: "正在读取首页推荐…",
    failed: "首页推荐读取失败",
    empty: "暂无首页推荐",
  },
  cache: {
    title: "本地缓存",
    loading: "正在读取本地缓存…",
    failed: "本地缓存读取失败",
    empty: "还没有缓存笔记",
  },
  search: {
    title: "搜索结果",
    loading: "正在搜索笔记…",
    failed: "搜索失败",
    empty: "没有找到匹配的笔记",
  },
};

export function Discover(): React.JSX.Element {
  useAccountSession();
  const [view, setView] = useState<View>("results");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState<FeedRequest>({ keyword: "" });
  const [cache, setCache] = useState<{ cache: true } | null>(null);
  const [sort, setSort] = useState<SortKey>("newest");
  const [sidebarOpen, setSidebarOpen] = useState(() => !window.matchMedia(mobileSidebarQuery).matches);
  const [post, setPost] = useState<{ entry: FeedEntryV1; trigger: HTMLButtonElement; scrollY: number }>();
  const [chatSelected, setChatSelected] = useState(true);
  const access = useSyncExternalStore(listenHost, chatAccess);
  const chat = useChat(access);
  const [panel, setPanel] = useState<"guide" | "settings" | null>(() => firstVisit() ? "guide" : null);
  function openSettings() {
    setPanel("settings");
  }
  const search = useRef<HTMLInputElement>(null);
  const sidebarId = useId();
  const tabsId = useId();
  const session = useSourceSession(integration);
  const connected = integration && session.source?.status === "authorized";
  const sourceTabs = useSourceTabs(integration, connected, session.expire);
  const results = useFeed(integration ? null : query);
  const cached = useFeed(cache);
  const isCache = view === "cache";
  const active = integration ? sourceTabs.active.state : isCache ? cached : results;
  const inactive = isCache ? results : cached;
  const snapshot = active.type === "ready" ? active.snapshot : integration ? sourceTabs.active.previous : undefined;
  const failure = active.type === "failed" ? active : undefined;
  const source = snapshot?.source ?? (inactive.type === "ready" ? inactive.snapshot.source : undefined);
  const name = source?.name ?? "小红书";
  const chatSources: readonly ChatSource[] = [
    { id: "xiaohongshu", name, logo: sourceLogo, connected: integration ? connected : true },
    ...upcomingSources.map(item => ({ ...item, connected: false })),
  ];
  const isHome = sourceTabs.active.keyword === "";
  const refreshLabel = isHome ? "刷新首页" : "刷新搜索结果";
  const labels = integration && isHome ? feedLabels.recommendations : isCache ? feedLabels.cache : feedLabels.search;
  const tabIndex = sourceTabs.tabs.indexOf(sourceTabs.active);
  const canBrowseCache = !integration && !isCache;
  const entries = snapshot?.entries ?? [];
  const displayedEntries = integration ? entries : sortEntries(entries, sort);
  const countText = snapshot === undefined
    ? ""
    : `${labels.title}：${entries.length} 条${integration ? "" : "示例"}笔记`;

  useEffect(() => {
    if (!sidebarOpen || !window.matchMedia(mobileSidebarQuery).matches) return;
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape" && !event.defaultPrevented) setSidebarOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  function toggleSidebar(): void {
    setSidebarOpen(open => !open);
  }

  function changeSession(action: "login" | "logout"): void {
    void session.change(action, () => {
      setPost(undefined);
      sourceTabs.reset();
      setInput("");
    });
  }

  function closeMobileSidebar(): void {
    if (window.matchMedia(mobileSidebarQuery).matches) setSidebarOpen(false);
  }

  function openSource(): void {
    setPost(undefined);
    closeMobileSidebar();
    if (integration) {
      selectTab("");
      return;
    }
    if ("keyword" in query && query.keyword === "" && (results.type === "ready" || results.type === "loading")) {
      setView("results");
      return;
    }
    submit("");
  }

  function showCache(): void {
    setCache({ cache: true });
    setView("cache");
  }

  function retry(): void {
    if (integration) sourceTabs.refresh();
    else if (isCache) setCache({ cache: true });
    else setQuery({ ...query });
  }

  function submit(value: string): void {
    setInput(value);
    if (integration) {
      sourceTabs.search(value);
      return;
    }
    setQuery({ keyword: value.trim() });
    setView("results");
  }

  function clearSearch(): void {
    if (integration) setInput("");
    else submit("");
    search.current?.focus();
  }

  function selectTab(keyword: string): void {
    sourceTabs.select(keyword);
    setInput(keyword);
  }

  function closeTab(keyword: string): void {
    const next = sourceTabs.close(keyword);
    if (next !== undefined) setInput(next);
  }

  return <div className={styles.shell} data-integration={integration || undefined}>
    {panel === "guide" && <Guide
      example={!integration}
      session={session}
      onLogin={() => changeSession("login")}
      onClose={() => {
        rememberVisit();
        setPanel(null);
      }}
    />}
    <Settings open={panel === "settings"}
      onGuide={() => setPanel("guide")}
      onOpenChange={open => { if (!open) setPanel(null); }}
    />
    <TopBar
      sidebarId={sidebarId}
      sidebarOpen={sidebarOpen}
      onToggleSidebar={toggleSidebar}
    />

    <div className={styles.body}>
      <Sidebar
        id={sidebarId}
        open={sidebarOpen}
        chatSelected={chatSelected}
        example={!integration}
        onSettings={openSettings}
        onChat={() => { setPost(undefined); setChatSelected(true); }}
        onSources={() => setChatSelected(false)}
      >
        {chatSelected ? <History key={access} open={sidebarOpen} chat={chat} onNavigate={closeMobileSidebar} /> : <Sources
          name={name}
          example={!integration}
          connected={connected}
          account={connected ? session.source?.accountName : undefined}
          loggingOut={session.pending === "logout"}
          logoutError={connected ? session.error : undefined}
          onSelect={openSource}
          onLogout={() => changeSession("logout")}
        />}
      </Sidebar>

      <Chat key={access} onSettings={openSettings} hidden={!chatSelected} chat={chat} sources={chatSources} />
      {post && <main className={styles.main}>
        <Post entry={post.entry} onBack={() => {
          setPost(undefined);
          requestAnimationFrame(() => {
            window.scrollTo(0, post.scrollY);
            post.trigger.focus({ preventScroll: true });
          });
        }} />
      </main>}
      <main className={styles.main} hidden={chatSelected || !!post}>
        <header className={styles.header}>
          <div className={`${styles.inner} ${styles.headerRow}`}>
            {integration ? <h1 className={styles.srOnly}>{name}</h1> : <div className={styles.titleRow}>
              <div className={styles.brand}>
                <img className={styles.sourceLogo} src={sourceLogo} alt="" />
                <h1 className={styles.title}>{name}</h1>
              </div>

              <div className={styles.utilities}>
                {entries.length > 1 && <Select
                  label="排序笔记"
                  value={sort}
                  options={sortOptions}
                  className={styles.sort}
                  onValueChange={setSort}
                />}
                <span className={styles.utilityLabel} data-on={isCache} aria-hidden="true">本地缓存</span>
                <Tooltip label={isCache ? "返回搜索结果" : "查看本地缓存"} side="bottom">
                  <Button
                    variant="glass"
                    size="icon-sm"
                    aria-label="本地缓存"
                    aria-pressed={isCache}
                    data-on={isCache || undefined}
                    className={styles.utilityButton}
                    icon={<Database aria-hidden="true" />}
                    onClick={isCache ? () => setView("results") : showCache}
                  />
                </Tooltip>
              </div>
            </div>}

            <div className={styles.searchControls}>
              {integration && <Tooltip label={refreshLabel} side="bottom" className={styles.refresh}>
                <IconButton
                  label={refreshLabel}
                  icon={<RefreshCw aria-hidden="true" />}
                  size="icon"
                  className={styles.roundIconButton}
                  disabled={!connected || !!session.pending || active.type === "loading"}
                  onClick={sourceTabs.refresh}
                />
              </Tooltip>}

              <form className={styles.search} role="search" onSubmit={event => {
                event.preventDefault();
                submit(search.current?.value ?? input);
              }}>
                {integration && <img className={styles.searchLogo} src={sourceLogo} alt="" />}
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
                  disabled={integration && (!connected || !!session.pending)}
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
                  disabled={integration && (!connected || !!session.pending || input.trim() === "")}
                />
              </form>
            </div>

            <p className={styles.srOnly} aria-live="polite">{(!integration || connected) && countText}</p>
          </div>
        </header>

        {integration && !connected ? <div className={styles.inner}>
          <div className={styles.empty}>
            {session.source && <img width="48" height="48" src={sourceLogo} alt="" />}
            <div className={styles.emptyTitle}>{session.source?.status === "expired" ? "小红书登录已过期"
              : session.source ? "小红书未连接"
              : session.error ? "无法读取小红书连接状态" : "正在检查小红书连接…"}</div>
            {session.source && <p className={styles.emptyDescription}>
              使用小红书 App 扫码，连接后即可浏览推荐、搜索帖子。无需登录 Navo。
            </p>}
            {session.error && <p className={styles.alert} role="alert">{session.error}</p>}
            {session.source ? <div className={styles.emptyActions}>
              <Button
                loading={session.pending === "login"}
                onClick={() => changeSession("login")}
              >扫码登录</Button>
              {session.pending === "login" && <p role="status">请在打开的小红书窗口使用 App 扫码。</p>}
            </div> : session.error && <Button onClick={session.retryStatus}>重试</Button>}
          </div>
        </div> : <div className={integration ? `${styles.inner} ${styles.feedLayout}` : styles.inner}>
          {integration && <Tabs
            id={tabsId}
            tabs={sourceTabs.tabs}
            active={sourceTabs.active.keyword}
            onSelect={selectTab}
            onClose={closeTab}
          />}
          <section
            className={styles.results}
            id={integration ? `${tabsId}-panel` : undefined}
            role={integration ? "tabpanel" : undefined}
            aria-label={integration ? undefined : labels.title}
            aria-labelledby={integration ? `${tabsId}-${tabIndex}` : undefined}
            aria-busy={integration ? active.type === "loading" : undefined}
            tabIndex={integration ? 0 : undefined}
          >
            {active.type === "loading" && <>
              {snapshot === undefined && <div className={styles.grid} aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => <Card key={index} className={styles.skeletonCard}>
                  <Skeleton className={styles.skeletonCover} />
                  <div className={styles.skeletonBody}>
                    <Skeleton shape="text" lines={3} />
                    <Skeleton width="45%" height={9} />
                  </div>
                </Card>)}
              </div>}
              <p className={styles.srOnly} role="status">{labels.loading}</p>
            </>}
            {snapshot && displayedEntries.length > 0 && <div className={styles.grid}>
              {displayedEntries.map((entry, index) => <EntryCard
                key={entry.id}
                entry={entry}
                onOpen={integration ? trigger => setPost({ entry, trigger, scrollY: window.scrollY }) : undefined}
                source={snapshot.source}
                index={index}
              />)}
            </div>}
            {(failure || (active.type === "ready" && entries.length === 0)) &&
              <div className={styles.empty}>
                <div className={styles.emptyIcon} data-tone={failure ? "danger" : undefined} aria-hidden="true">
                  {failure ? <Database /> : <Search />}
                </div>
                <div className={styles.emptyText}>
                  <div className={styles.emptyTitle}>{failure ? labels.failed : labels.empty}</div>
                  {failure
                    ? <p className={styles.alert} role="alert">{failure.message}</p>
                    : canBrowseCache && <p className={styles.emptyDescription}>换个关键词试试，或浏览已有的缓存示例。</p>}
                </div>
                {(failure || canBrowseCache) && <div className={styles.emptyActions}>
                  {failure?.retryable && <Button onClick={retry}>重试</Button>}
                  {canBrowseCache && <Button variant="secondary" onClick={showCache}>查看本地缓存</Button>}
                </div>}
              </div>}
          </section>
        </div>}
      </main>
    </div>

    {sidebarOpen && <button
      type="button"
      className={styles.scrim}
      aria-label="关闭侧边栏抽屉"
      onClick={() => setSidebarOpen(false)}
    />}
  </div>;
}
