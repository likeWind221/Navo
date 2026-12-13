import { memo } from "react";
import ReactMarkdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import "katex/dist/katex.min.css";
import styles from "./style.module.css";

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return <div className={styles.markdown}>
    <ReactMarkdown skipHtml remarkPlugins={[gfm, math]} rehypePlugins={[katex]}
      components={{
        img: ({ alt }) => <span>{alt}</span>,
        a: ({ href, children }) => href && /^https?:\/\//i.test(href)
          ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
          : <span>{children}</span>,
        table: ({ children }) => <div className={styles.table}><table>{children}</table></div>,
      }}>{text}</ReactMarkdown>
  </div>;
});
