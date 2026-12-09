import { ChevronDown } from "lucide-react";
import { cx } from "./cx";
import styles from "./Select.module.css";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export interface SelectProps {
  /** 无障碍名称；原生 select 没有可见 label 时必须提供 */
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onValueChange: (value: string) => void;
  readonly size?: "sm" | "md";
  readonly className?: string | undefined;
  readonly disabled?: boolean;
}

/** 原生 select + 自绘箭头：保留键盘与移动端原生选择器，只换外观。 */
export function Select({
  label,
  value,
  options,
  onValueChange,
  size = "sm",
  className,
  disabled,
}: SelectProps): React.JSX.Element {
  return <span className={cx(styles.wrap, className)} data-size={size}>
    <select
      className={styles.select}
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={event => onValueChange(event.target.value)}
    >
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <ChevronDown className={styles.chevron} aria-hidden="true" />
  </span>;
}
