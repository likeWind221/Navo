import type { FeedEntryV1 } from "../api/feed";
import { EntryCard } from "../discover/Entry";
import logo from "../assets/xiaohongshu.png";
import { referenceNodes, type Post } from "./references";
import { memo } from "react";
import ReactMarkdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import "katex/dist/katex.min.css";
import styles from "./style.module.css";

export const Markdown = memo(function Markdown({ text, refs = [], posts = new Map(), onOpen }: {
  text: string;
  refs?: Post[];
  posts?: Map<string, Post>;
  onOpen?: (entry: FeedEntryV1, trigger: HTMLButtonElement) => void;
}) {
  const { nodes, plugin } = referenceNodes(refs, posts);
  return <div className={styles.markdown}>
    <ReactMarkdown skipHtml remarkPlugins={[gfm, math]} rehypePlugins={[plugin, katex]}
      components={{
        div: ({ node, ...props }) => {
          const entry = node && nodes.get(node)?.entry;
          if (!entry || !onOpen) return <div {...props} />;
          return <EntryCard entry={entry} variant="compact" onOpen={trigger => onOpen(entry, trigger)}
            source={{ name: entry.sourceId === "xiaohongshu" ? "小红书" : entry.sourceId, mode: "connected" }} />;
        },
        span: ({ node, ...props }) => {
          const entry = node && nodes.get(node)?.entry;
          if (!entry || !onOpen) return <span {...props} />;
          const title = entry.title.trim() || entry.author || "查看帖子";
          return <button type="button" className={styles.reference} title={title}
            onClick={event => onOpen(entry, event.currentTarget)}>
            {entry.sourceId === "xiaohongshu" && <img src={logo} alt="" width="15" height="15" />}
            <span>{title}</span>
          </button>;
        },
        img: ({ alt }) => <span>{alt}</span>,
        a: ({ href, children }) => href && /^https?:\/\//i.test(href)
          ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          : <span>{children}</span>,
        table: ({ children }) => <div className={styles.table}><table>{children}</table></div>,
      }}>{text}</ReactMarkdown>
  </div>;
});
