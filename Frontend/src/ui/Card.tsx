import type { ComponentProps, ElementType } from "react";
import { cx } from "./cx";
import styles from "./Card.module.css";

export type CardVariant = "solid" | "glass" | "outline";

export interface CardProps extends ComponentProps<"div"> {
  readonly as?: Extract<ElementType, "div" | "article" | "section" | "li">;
  readonly variant?: CardVariant;
  readonly interactive?: boolean;
}

export function Card({
  as = "div",
  variant = "solid",
  interactive = false,
  className,
  ...props
}: CardProps): React.JSX.Element {
  const Tag = as as "div";
  return <Tag
    data-variant={variant}
    data-interactive={interactive || undefined}
    className={cx(styles.card, className)}
    {...props}
  />;
}
