import { useId } from "react";
import type { CSSProperties } from "react";
import { ArrowUpRight, Copy, X } from "lucide-react";
import { Badge, Button, Card, DialogClose, DialogContent, DialogTrigger, Dialog, Tooltip, cx, useToast } from "@/ui";
import { copyText } from "../clipboard";
import { externalHref } from "../link";
import type { FeedEntryV1, FeedSourceV1 } from "../api/feed.js";
import styles from "./style.module.css";

function Cover({ entry, className }: { entry: FeedEntryV1; className?: string | undefined }): React.JSX.Element | null {
  if (entry.exampleCover === undefined) return null;
  const backgroundPosition = `${(entry.exampleCover % 3) * 50}% ${Math.floor(entry.exampleCover / 3) * 100}%`;
  return <div
    className={cx(styles.cover, className)}
    style={{ backgroundPosition }}
    aria-hidden="true"
  />;
}

function EntryMeta({ entry, className }: { entry: FeedEntryV1; className?: string | undefined }): React.JSX.Element {
  return <div className={cx(styles.meta, className)}>
    <span className={styles.avatar} aria-hidden="true">{entry.author.slice(0, 1)}</span>
    <span className={styles.author}>{entry.author}</span>
    <span className={styles.metaDot} aria-hidden="true" />
    <time dateTime={entry.date}>{entry.date.slice(5).replace("-", "/")}</time>
  </div>;
}

export function EntryCard({ entry, source, index }: {
  readonly entry: FeedEntryV1;
  readonly source: FeedSourceV1;
  readonly index: number;
}): React.JSX.Element {
  const original = entry.originalUrl ? externalHref(entry.originalUrl) : null;
  const titleId = useId();
  const summaryId = useId();
  const { toast } = useToast();
  const hasCover = entry.exampleCover !== undefined;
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
    <Card as="article" interactive className={styles.card} style={stagger}>
      {hasCover && <div className={styles.coverFrame}>
        <Cover entry={entry} className={styles.cover} />
        <span className={styles.coverVeil} aria-hidden="true" />
        <Badge variant="glass" className={styles.topic}>{entry.topic}</Badge>
      </div>}
      <div className={styles.cardBody}>
        {!hasCover && <Badge variant="secondary" className={styles.topic}>{entry.topic}</Badge>}
        <h3 className={styles.cardTitle}>
          <DialogTrigger className={styles.trigger}>{entry.title}</DialogTrigger>
        </h3>
        <p className={styles.summary}>{entry.summary}</p>
        <EntryMeta entry={entry} />
      </div>
    </Card>

    <DialogContent className={styles.dialog} labelledBy={titleId} describedBy={summaryId}>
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
        <Badge variant="secondary">{entry.topic}</Badge>
        <h2 id={titleId} className={styles.dialogTitle}>{entry.title}</h2>
        <EntryMeta entry={entry} className={styles.dialogMeta} />
        <p id={summaryId} className={styles.dialogSummary}>{entry.summary}</p>
      </div>

      {original !== null && <div className={styles.dialogFooter}>
        <a className={styles.originalLink} href={original} target="_blank" rel="noopener noreferrer">
          打开原文 <ArrowUpRight aria-hidden="true" />
        </a>
        <Button variant="ghost" size="sm" icon={<Copy aria-hidden="true" />} onClick={copyOriginal}>复制链接</Button>
      </div>}
    </DialogContent>
  </Dialog>;
}
