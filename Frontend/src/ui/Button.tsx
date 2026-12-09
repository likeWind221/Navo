import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "link";
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon-sm" | "icon" | "icon-lg";

export interface ButtonProps extends ComponentProps<"button"> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly block?: boolean;
  readonly loading?: boolean;
  readonly icon?: ReactNode;
}

/** 统一按钮：变体只描述“语义强弱”，尺寸只描述“占位大小”，两者互不耦合。 */
export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  block = false,
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps): React.JSX.Element {
  return <button
    type={type}
    data-variant={variant}
    data-size={size}
    data-block={block || undefined}
    data-loading={loading || undefined}
    aria-busy={loading || undefined}
    disabled={disabled === true || loading}
    className={cx(styles.button, className)}
    {...props}
  >
    {loading ? <span className={styles.spinner} aria-hidden="true" /> : icon}
    {children}
  </button>;
}
