import type { CSSProperties } from "react";
import { cx } from "./cx";
import styles from "./Skeleton.module.css";

export interface SkeletonProps {
  readonly shape?: "block" | "text" | "circle";
  readonly width?: CSSProperties["width"];
  readonly height?: CSSProperties["height"];
  readonly className?: string | undefined;
  /** 文本骨架的宽度比例，用来模拟长短不一的段落 */
  readonly lines?: number;
}

/** 加载占位。形状用 data-shape 描述，尺寸交给调用方，避免组件里再发明尺寸档位。 */
export function Skeleton({ shape = "block", width, height, className, lines = 1 }: SkeletonProps): React.JSX.Element {
  if (shape === "text" && lines > 1) {
    return <div className={cx(styles.stack, className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => <span
        key={index}
        className={styles.skeleton}
        data-shape="text"
        style={{ width: index === lines - 1 ? "64%" : "100%" }}
      />)}
    </div>;
  }
  return <span
    className={cx(styles.skeleton, className)}
    data-shape={shape}
    style={{ width, height }}
    aria-hidden="true"
  />;
}
