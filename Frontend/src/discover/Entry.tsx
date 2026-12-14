import { useId, useState } from "react";
import type { CSSProperties } from "react";
import { ArrowUpRight, Bookmark, Copy, Heart, ImageIcon, Play, X } from "lucide-react";
import { Badge, Button, Card, DialogClose, DialogContent, DialogTrigger, Dialog, Tooltip, cx, useToast } from "@/ui";
import { copyText } from "../clipboard";
import { externalHref } from "../link";
import type { FeedEntryV1, FeedSourceV1 } from "../api/feed.js";
import xiaohongshuLogo from "../assets/xiaohongshu.png";
import styles from "./style.module.css";

const compactLikes = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });

function Cover({ entry, className }: { entry: FeedEntryV1; className?: string | undefined }): React.JSX.Element | null {
  if (entry.coverUrl) return <img
    className={cx(className, styles.remoteCover)}
    referrerPolicy="no-referrer"
    src={entry.coverUrl}
    alt=""
    loading="lazy"
  />;
  if (entry.exampleCover === undefined) return null;
  const backgroundPosition = `${(entry.exampleCover % 3) * 50}% ${Math.floor(entry.exampleCover / 3) * 100}%`;
  return <div
    className={cx(styles.cover, className)}
    style={{ backgroundPosition }}
    aria-hidden="true"
  />;
}

function EntryMeta({ entry, className }: { entry: FeedEntryV1; className?: string | undefined }): React.JSX.Element | null {
  if (!entry.author && !entry.date) return null;
  return <div className={cx(styles.meta, className)}>
    {entry.author && <>
      <span className={styles.avatar} aria-hidden="true">
        {Array.from(entry.author)[0]}
        {entry.authorAvatarUrl && <img
          key={entry.authorAvatarUrl}
          src={entry.authorAvatarUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={event => { event.currentTarget.hidden = true; }}
        />}
      </span>
      <span className={styles.author}>{entry.author}</span>
    </>}
    {entry.author && entry.date && <span className={styles.metaDot} aria-hidden="true" />}
    {entry.date && <time dateTime={entry.date}>{entry.date.slice(5).replace("-", "/")}</time>}
  </div>;
}

export function EntryCard({ entry, source, index = 0, onOpen, variant = "grid" }: {
  readonly entry: FeedEntryV1;
  readonly source: Pick<FeedSourceV1, "name" | "mode">;
  readonly variant?: "grid" | "compact";
  readonly onOpen?: ((trigger: HTMLButtonElement) => void) | undefined;
  readonly index?: number;
}): React.JSX.Element {
  const original = entry.originalUrl ? externalHref(entry.originalUrl) : null;
  const titleId = useId();
  const summaryId = useId();
  const { toast } = useToast();
  const compact = variant === "compact";
  const [failed, setFailed] = useState<string>();
  const hasCover = entry.exampleCover !== undefined || Boolean(entry.coverUrl && entry.coverUrl !== failed);
  const title = entry.title.trim() || (entry.type === "video" ? "未命名视频" : "未命名笔记");
  const stagger = { "--i": Math.min(index, 10) } as CSSProperties;

  async function copyOriginal(): Promise<void> {
    if (original === null) return;
    try {
      await copyText(original);
      toast("原文链接已复制", { tone: "success" });
    } catch {
      toast("复制失败，请在浏览器中打开原文", { tone: "danger" });
    }
  }

  return <Dialog>
    <Card as="article" interactive className={cx(styles.card, compact && styles.compact)} style={compact ? undefined : stagger} data-cover={hasCover}>
      {!compact && <Button
        variant="glass"
        size="icon"
        className={styles.bookmark}
        icon={<Bookmark aria-hidden="true" />}
        aria-label="收藏动效预览"
        onClick={event => {
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          event.currentTarget.querySelector("svg")?.animate(
            [
              { transform: "scale(0.85)", fill: "transparent" },
              { transform: "scale(1.2)", fill: "currentColor", offset: 0.45 },
              { transform: "scale(1)", fill: "transparent" },
            ],
            { duration: 320, easing: "ease-out" },
          );
        }}
      />}
      {compact && !hasCover && <div className={styles.coverFrame}>
        {entry.type === "video" ? <Play size={22} role="img" aria-label="视频" /> : <ImageIcon size={22} aria-hidden="true" />}
      </div>}
      {entry.type === "video" && (!compact || hasCover) && <span className={styles.videoMark} role="img" aria-label="视频">
        <Play size={15} fill="currentColor" aria-hidden="true" />
      </span>}
      {hasCover && <div className={styles.coverFrame} onErrorCapture={compact ? () => setFailed(entry.coverUrl) : undefined}>
        <Cover entry={entry} className={styles.cover} />
        <span className={styles.coverVeil} aria-hidden="true" />
        {entry.topic && <Badge variant="glass" className={styles.topic}>{entry.topic}</Badge>}
      </div>}
      <div className={styles.cardBody}>
        {!hasCover && entry.topic && <Badge variant="secondary" className={styles.topic}>{entry.topic}</Badge>}
        {compact && <span className={styles.sourceLabel}>
          {entry.sourceId === "xiaohongshu" && <img src={xiaohongshuLogo} alt="" width={18} height={18} />}
          {source.name}
        </span>}
        <h3 className={styles.cardTitle}>
          {onOpen
            ? <button type="button" className={styles.trigger} onClick={event => onOpen(event.currentTarget)}>{title}</button>
            : <DialogTrigger className={styles.trigger}>{title}</DialogTrigger>}
        </h3>
        {entry.summary && <p className={styles.summary}>{entry.summary}</p>}
        {(entry.author || entry.date || entry.likes !== undefined) && <div className={styles.cardFooter}>
          <EntryMeta entry={entry} />
          {entry.likes !== undefined && <span className={styles.likes}>
            <Heart aria-hidden="true" />
            <span aria-hidden="true">{compactLikes.format(entry.likes)}</span>
            <span className={styles.srOnly}>{entry.likes.toLocaleString("zh-CN")} 次点赞</span>
          </span>}
        </div>}
      </div>
    </Card>

    {!onOpen && <DialogContent className={styles.dialog} labelledBy={titleId} describedBy={entry.summary ? summaryId : undefined}>
      <div className={styles.dialogBar}>
        <span className={styles.dialogSource}>
          <span className={styles.dialogMark} aria-hidden="true" />{source.name}{source.mode === "example" ? " · 示例笔记" : ""}
        </span>
        <Tooltip label="关闭预览">
          <DialogClose className={styles.dialogClose} aria-label="关闭预览"><X aria-hidden="true" /></DialogClose>
        </Tooltip>
      </div>

      {hasCover && <div className={styles.dialogCoverFrame}>
        <Cover entry={entry} className={styles.dialogCover} />
        <span className={styles.coverVeil} aria-hidden="true" />
      </div>}

      <div className={styles.dialogBody}>
        {entry.topic && <Badge variant="secondary">{entry.topic}</Badge>}
        <h2 id={titleId} className={styles.dialogTitle}>{title}</h2>
        <EntryMeta entry={entry} className={styles.dialogMeta} />
        {entry.summary && <p id={summaryId} className={styles.dialogSummary}>{entry.summary}</p>}
      </div>

      {original !== null && <div className={styles.dialogFooter}>
        <a className={styles.originalLink} href={original} target="_blank" rel="noopener noreferrer">
          打开原文 <ArrowUpRight aria-hidden="true" />
        </a>
        <Button variant="ghost" size="sm" icon={<Copy aria-hidden="true" />} onClick={copyOriginal}>复制链接</Button>
      </div>}
    </DialogContent>}
  </Dialog>;
}
