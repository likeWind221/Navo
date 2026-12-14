import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, Bookmark, Copy, Heart, LoaderCircle, MessageCircle, RefreshCw, Share2 } from "lucide-react";
import { copyText } from "../clipboard";
import sourceLogo from "../assets/xiaohongshu.png";
import { PostMedia } from "./PostMedia";
import { Skeleton, useToast } from "@/ui";
import type { FeedEntryV1 } from "../api/feed";
import { getComments, readPost, type SourceComment, type SourceDetail } from "../api/sources";
import { externalHref } from "../link";
import styles from "./Post.module.css";

type Note = SourceDetail["entry"];


export function Post({ entry, onBack }: { entry: FeedEntryV1; onBack: () => void }) {
  const { toast } = useToast();
  const [note, setNote] = useState<Note>();
  const [failure, setFailure] = useState<string>();
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const original = externalHref(entry.originalUrl ?? "");
  useEffect(() => {
    const controller = new AbortController();
    const token = original && new URL(original).searchParams.get("xsec_token");
    const timer = window.setTimeout(async () => {
      let body: Note | undefined;
      try {
        const full = await readPost({
          sourceId: entry.sourceId ?? "xiaohongshu", id: entry.id, ...(token ? { token } : {}),
        }, controller.signal, attempt > 0, partial => {
          body = partial;
          if (!controller.signal.aborted) setNote(partial);
        });
        if (!controller.signal.aborted) setNote(full);
      } catch (error) {
        if (!controller.signal.aborted) {
          if (body) setNote({ ...body, commentStatus: "unavailable" });
          else setFailure(error instanceof Error && error.message === "source_login_required"
            ? "请在内容源中重新登录后再试"
            : error instanceof Error && error.message === "source_verification_required"
              ? "请在内容源中完成验证后再试" : "暂时无法加载这篇笔记");
        }
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, entry.id, entry.sourceId, original]);

  function reload() {
    setPending(true);
    setFailure(undefined);
    setAttempt(value => value + 1);
  }

  const author = note?.author?.name || entry.author;
  const stats = note?.stats;
  const metrics = [
    { label: "点赞", Icon: Heart, value: stats?.likes ?? entry.likes },
    { label: "收藏", Icon: Bookmark, value: stats?.collections },
    { label: "评论", Icon: MessageCircle, value: stats?.comments },
    { label: "分享", Icon: Share2, value: stats?.shares },
  ];
  const cover = note?.cover || entry.coverUrl;
  const images = note?.images?.length ? note.images : cover ? [cover] : [];
  return <div className={styles.page} onKeyDown={event => {
    if (event.key === "Escape" && !document.fullscreenElement) onBack();
  }}>
    <header className={styles.bar}>
      <button type="button" autoFocus onClick={onBack}><ArrowLeft size={17} />返回</button>
      <span className={styles.source}>{entry.sourceId && entry.sourceId !== "xiaohongshu" ? entry.sourceId : <><img src={sourceLogo} alt="" />小红书</>}</span>
      <button disabled={pending} title="刷新详情" aria-label="刷新详情" onClick={reload}><RefreshCw size={15} /></button>
      {original && <button aria-label="复制链接" title="复制链接" onClick={async () => {
        try {
          await copyText(original);
          toast("原文链接已复制", { tone: "success" });
        } catch {
          toast("复制失败，请打开原文复制链接", { tone: "danger" });
        }
      }}><Copy size={16} /></button>}
      {original && <a href={original} target="_blank" rel="noopener noreferrer">打开原文<ArrowUpRight size={15} /></a>}
    </header>
    {failure ? <div className={styles.failure} role="alert">
      <strong>{failure}</strong>
      <button onClick={reload}>重新加载</button>
    </div> : <div className={styles.columns} aria-busy={!note}>
      <article className={styles.note} tabIndex={0} aria-label="笔记详情">
        <PostMedia key={attempt} note={note} images={images} pending={pending} reload={reload} />
        <div className={styles.copy}>
          <h1>{note?.title || entry.title}</h1>
          {!note && <>
            <div className={styles.loading} role="status"><LoaderCircle size={16} />正在加载笔记和评论…</div>
            <Skeleton shape="text" lines={3} />
          </>}
          {note?.description && <p>{note.description.split(/(https?:\/\/[^\s，。！？]+|#[^#\s]+?\[话题\]#)/gu).map((part, index) =>
            part.startsWith("http") && externalHref(part)
              ? <a key={index} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
              : part.endsWith("[话题]#") ? <span key={index} className={styles.tags}>{part.replace("[话题]#", "")}</span> : part
          )}</p>}
          {!!note?.tags?.length && <div className={styles.tags}>{note.tags.filter(tag => !note.description?.includes("#" + tag)).map(tag => "#" + tag).join("  ")}</div>}
        </div>
        {(author || note?.publishedAt || entry.date || metrics.some(item => item.value !== undefined)) && <footer aria-label="笔记互动数据" className={styles.metrics}>
          <div className={styles.counts}>
            {metrics.map(({ Icon, label, value }) => value !== undefined &&
              <span key={label} title={label}><Icon size={17} aria-label={label} />{value.toLocaleString("zh-CN")}</span>)}
          </div>
          <div className={styles.byline}>
            {author && <>
              <Avatar name={author} src={note?.author?.avatarUrl ?? entry.authorAvatarUrl} />
              <strong>{author}</strong>
            </>}
            <time>{(note?.publishedAt || entry.date)?.slice(0, 10)}</time>
            {note?.ipLocation && <span>{note.ipLocation}</span>}
          </div>
        </footer>}
      </article>
      <Comments sourceId={entry.sourceId ?? "xiaohongshu"} key={attempt} ownerAvatar={note?.author?.avatarUrl ?? entry.authorAvatarUrl} note={note} pending={pending} reload={reload} />
    </div>}
  </div>;
}

function Avatar({ name, src }: { name: string; src: string | undefined }) {
  return <span className={styles.avatar} aria-hidden="true">
    {Array.from(name)[0]}
    {src && <img key={src} src={src} alt="" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />}
  </span>;
}

function Comments({ sourceId, note, pending, reload, ownerAvatar }: { sourceId: string; ownerAvatar: string | undefined; note: Note | undefined; pending: boolean; reload: () => void }) {
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const [extra, setExtra] = useState<SourceComment[]>([]);
  const [next, setNext] = useState<string | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const cursor = next === undefined ? note?.nextCursor : next;
  async function loadMore() {
    if (!note || !cursor || controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    try {
      const batch = await getComments(sourceId, note.id, cursor, request.signal);
      if (request.signal.aborted) return;
      const known = new Set(comments.map(commentKey));
      setExtra([...extra, ...batch.comments.filter(item => {
        const key = commentKey(item);
        if (known.has(key)) return false;
        known.add(key);
        return true;
      })]);
      setNext(batch.nextCursor ?? null);
    } catch {
      if (!request.signal.aborted) setError(true);
    } finally {
      controller.current = null;
      if (!request.signal.aborted) setBusy(false);
    }
  }
  const [sort, setSort] = useState<"推荐" | "最热" | "最新">("最热");
  const comments = [...(note?.comments ?? []), ...extra];
  const dated = comments.length > 0 && comments.every(item => Number.isFinite(Date.parse(item.publishedAt ?? "")));
  if (sort !== "推荐") comments.sort((a, b) => sort === "最新"
    ? Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!)
    : (b.likes ?? 0) - (a.likes ?? 0));
  return <section className={styles.comments} aria-label="评论" tabIndex={0}>
    <header>
      <h2>评论 {note?.stats?.comments ?? (comments.length || "")}</h2>
      {comments.length > 0 && <div className={styles.sort}>
        {(["推荐", "最热", "最新"] as const).map(label => <button key={label} aria-pressed={sort === label}
          disabled={label === "最新" && !dated}
          title={label === "最新" && !dated ? "当前评论缺少发布时间" : "仅对已加载评论排序"}
          onClick={event => {
            setSort(label);
            event.currentTarget.closest("section")?.scrollTo(0, 0);
          }}>{label}</button>)}
      </div>}
    </header>
    {pending || !note ? <div role="status" aria-label="正在加载评论"><Skeleton shape="text" lines={5} /></div> : !comments.length &&
      <p className={styles.hint}>{note.commentStatus === "empty" || note.stats?.comments === 0 ? "暂无评论" : "暂未获取到评论"}</p>}
    {!pending && comments.map(item => <Comment key={commentKey(item)} item={item} ownerAvatar={ownerAvatar} />)}
    {!pending && (error || note?.commentStatus === "unavailable"
      ? <button className={styles.more} onClick={reload}>{error ? "评论会话已中断，刷新详情" : "重新读取评论"}</button>
      : cursor ? <button className={styles.more} disabled={busy} onClick={loadMore}>
        {busy ? "正在加载…" : "加载更多评论"}
      </button> : !!comments.length && <p className={styles.hint}>{!extra.length && note?.commentStatus === "partial" ? "仅展示首屏" : "已展示"} {comments.length} 条评论</p>)}
  </section>;
}

function commentKey(item: SourceComment) {
  return item.id ?? JSON.stringify([item.authorId ?? item.author, item.content, item.publishedAt]);
}

function Comment({ item, ownerAvatar }: { item: SourceComment; ownerAvatar: string | undefined }) {
  const [expanded, setExpanded] = useState(false);
  const [showReplies, setShowReplies] = useState(false);
  const long = Array.from(item.content).length > 140 || item.content.split("\n").length > 5;
  return <div className={styles.comment}>
    <Avatar name={item.author || "匿"} src={item.avatarUrl ?? (item.isAuthor ? ownerAvatar : undefined)} />
    <div>
      <strong>{item.author || "匿名用户"}</strong>
      {item.isAuthor && <small className={styles.owner}>作者</small>}
      <p className={long && !expanded ? styles.clamped : undefined}>{item.content}</p>
      {long && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "收起" : "展开全文"}</button>}
      <div className={styles.meta}>
        {item.publishedAt && <time>{new Date(item.publishedAt).toLocaleString("zh-CN")}</time>}
        {item.ipLocation && <span>{item.ipLocation}</span>}
        {item.likes !== undefined && <span><Heart size={14} aria-label="点赞" /> {item.likes}</span>}
      </div>
      {!!item.replies?.length && <>
        <button aria-expanded={showReplies} onClick={() => setShowReplies(!showReplies)}>
          {showReplies ? "收起回复" : "查看 " + item.replies.length + " 条回复"}
        </button>
        {showReplies && item.replies.map(reply => <Comment key={commentKey(reply)} item={reply} ownerAvatar={ownerAvatar} />)}
      </>}
    </div>
  </div>;
}
