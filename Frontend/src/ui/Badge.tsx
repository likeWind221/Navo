import type { ComponentProps } from "react";
import { cx } from "./cx";
import styles from "./Badge.module.css";

export type BadgeVariant = "primary" | "accent" | "secondary" | "outline" | "success" | "warning" | "danger" | "glass";
export type BadgeSize = "sm" | "md";

export interface BadgeProps extends ComponentProps<"span"> {
  readonly variant?: BadgeVariant;
  readonly size?: BadgeSize;
}

export function Badge({ variant = "secondary", size = "sm", className, ...props }: BadgeProps): React.JSX.Element {
  return <span data-variant={variant} data-size={size} className={cx(styles.badge, className)} {...props} />;
}
