import { useState, type ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Tooltip.module.css";

export function Tooltip({ label, side = "top", className, children }: {
  readonly label: string;
  readonly side?: "top" | "bottom" | "right";
  readonly className?: string | undefined;
  readonly children: ReactNode;
}): React.JSX.Element {
  const [dismissed, setDismissed] = useState(false);

  return <span
    className={cx(styles.wrap, className)}
    data-side={side}
    data-hidden={dismissed || undefined}
    onClickCapture={() => setDismissed(true)}
    onPointerEnter={() => setDismissed(false)}
    onFocusCapture={() => setDismissed(false)}
  >
    {children}
    <span className={styles.bubble} aria-hidden="true">{label}</span>
  </span>;
}
