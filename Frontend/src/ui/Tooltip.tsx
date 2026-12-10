import type { ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Tooltip.module.css";

/** 可视化提示气泡。无障碍名称由控件自身的 aria-label 提供，气泡对读屏器隐藏。 */
export function Tooltip({ label, side = "top", className, children }: {
  readonly label: string;
  readonly side?: "top" | "bottom" | "right";
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element {
  return <span className={cx(styles.wrap, className)} data-side={side}>
    {children}
    <span className={styles.bubble} aria-hidden="true">{label}</span>
  </span>;
}
