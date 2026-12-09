import type { ComponentProps, ElementType } from "react";
import { cx } from "./cx";
import styles from "./Card.module.css";

export type CardVariant = "solid" | "glass" | "outline";

export interface CardProps extends ComponentProps<"div"> {
  /** 语义容器：需要 article/section/li 时不必再套一层 */
  readonly as?: Extract<ElementType, "div" | "article" | "section" | "li">;
  readonly variant?: CardVariant;
  /** 可点击、可聚焦的卡片：悬停与 focus-within 共用一套高亮 */
  readonly interactive?: boolean;
}

export function Card({
  as = "div",
  variant = "solid",
  interactive = false,
  className,
  ...props
}: CardProps): React.JSX.Element {
  // div / article / section / li 共享 HTMLAttributes，这里按 div 处理即可，运行时仍是真实标签。
  const Tag = as as "div";
  return <Tag
    data-variant={variant}
    data-interactive={interactive || undefined}
    className={cx(styles.card, className)}
    {...props}
  />;
}
