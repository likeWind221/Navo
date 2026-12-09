import type { ComponentProps } from "react";
import { cx } from "./cx";
import styles from "./Input.module.css";

export type InputSize = "sm" | "md" | "lg";

export interface InputProps extends Omit<ComponentProps<"input">, "size"> {
  readonly size?: InputSize;
  /** bare：嵌在自定义容器里（例如搜索条）时只保留文字，不画自己的边框 */
  readonly variant?: "field" | "bare";
}

export function Input({ size = "md", variant = "field", className, ...props }: InputProps): React.JSX.Element {
  return <input
    data-size={size}
    data-variant={variant}
    className={cx(styles.input, className)}
    {...props}
  />;
}
