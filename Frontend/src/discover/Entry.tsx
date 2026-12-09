import { ArrowUpRight, X } from "lucide-react";
import { externalHref } from "../../shared/link";
import { Avatar, AvatarFallback } from "@/ui/shadcn/avatar";
import { Badge } from "@/ui/shadcn/badge";
import { Button } from "@/ui/shadcn/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/ui/shadcn/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/ui/shadcn/dialog";
import type { FeedEntryV1, FeedSourceV1 } from "../../../Discover/shared/http/feed.js";
import styles from "./style.module.css";

function Cover({ entry }: { entry: FeedEntryV1 }): React.JSX.Element | null {
  if (entry.exampleCover === undefined) return null;
  const backgroundPosition = `${(entry.exampleCover % 3) * 50}% ${Math.floor(entry.exampleCover / 3) * 100}%`;
  return <div className={styles.cover} style={{ backgroundPosition }} aria-hidden="true" />;
}

function EntryMeta({ entry }: { entry: FeedEntryV1 }): React.JSX.Element {
  return <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
    <Avatar className="size-5" aria-hidden="true">
      <AvatarFallback className="bg-secondary text-[10px] text-secondary-foreground">{entry.author.slice(0, 1)}</AvatarFallback>
    </Avatar>
    <span>{entry.author}</span>
    <span aria-hidden="true">·</span>
    <time dateTime={entry.date}>{entry.date.slice(5).replace("-", "/")}</time>
  </span>;
}

export function EntryCard({ entry, source }: { entry: FeedEntryV1; source: FeedSourceV1 }): React.JSX.Element {
  const original = entry.originalUrl ? externalHref(entry.originalUrl) : null;
  return <Dialog>
    <Card role="article" className="relative gap-0 overflow-hidden border-border py-0 shadow-none transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-ring/50">
      <Cover entry={entry} />
      <CardContent className="flex flex-1 flex-col items-start gap-1.5 px-3.5 py-3.5">
        <Badge variant="secondary" className="text-[11px]">{entry.topic}</Badge>
        <CardTitle className="leading-snug">
          <h3 className="m-0">
            <DialogTrigger asChild>
              <Button variant="link" className="h-auto justify-start whitespace-normal p-0 text-left text-[15px] leading-snug font-semibold text-foreground hover:no-underline after:absolute after:inset-0">
                {entry.title}
              </Button>
            </DialogTrigger>
          </h3>
        </CardTitle>
        <CardDescription className="line-clamp-2 text-xs leading-relaxed">{entry.summary}</CardDescription>
        <div className="mt-auto pt-1.5"><EntryMeta entry={entry} /></div>
      </CardContent>
    </Card>
    <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-auto border-border p-0 sm:max-w-xl">
      <div className="flex items-center justify-between px-4 py-2 text-xs text-muted-foreground">
        <span>{source.name}{source.mode === "example" && " · 示例笔记"}</span>
        <DialogClose asChild>
          <Button variant="ghost" size="icon-sm" type="button" aria-label="关闭预览"><X aria-hidden="true" /></Button>
        </DialogClose>
      </div>
      <Cover entry={entry} />
      <DialogHeader className="gap-2 px-5 py-5 text-left">
        <DialogTitle className="m-0 text-xl leading-snug">{entry.title}</DialogTitle>
        <EntryMeta entry={entry} />
        <DialogDescription className="mt-2 mb-0 leading-relaxed">{entry.summary}</DialogDescription>
        {original && <Button variant="link" asChild className="self-start px-0">
          <a href={original} target="_blank" rel="noopener noreferrer">打开原文 <ArrowUpRight aria-hidden="true" /></a>
        </Button>}
      </DialogHeader>
    </DialogContent>
  </Dialog>;
}
