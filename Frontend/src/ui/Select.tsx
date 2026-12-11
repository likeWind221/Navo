import { ChevronDown } from "lucide-react";
import { cx } from "./cx";
import styles from "./Select.module.css";

export interface SelectOption<Value extends string = string> {
  readonly value: Value;
  readonly label: string;
}

export interface SelectProps<Value extends string = string> {
  readonly label: string;
  readonly value: Value;
  readonly options: readonly SelectOption<Value>[];
  readonly onValueChange: (value: Value) => void;
  readonly size?: "sm" | "md";
  readonly className?: string | undefined;
  readonly disabled?: boolean;
}

export function Select<Value extends string>({
  label,
  value,
  options,
  onValueChange,
  size = "sm",
  className,
  disabled,
}: SelectProps<Value>): React.JSX.Element {
  return <span className={cx(styles.wrap, className)} data-size={size}>
    <select
      className={styles.select}
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={event => onValueChange(event.currentTarget.value as Value)}
    >
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <ChevronDown className={styles.chevron} aria-hidden="true" />
  </span>;
}
