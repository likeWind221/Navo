import type { ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./Button";

export interface IconButtonProps {
  /** 必填：图标按钮没有可见文字，无障碍名称只能来自这里 */
  readonly label: string;
  readonly icon: ReactNode;
  readonly variant?: ButtonVariant;
  readonly size?: Extract<ButtonSize, "icon-sm" | "icon" | "icon-lg">;
  readonly className?: string | undefined;
  readonly disabled?: boolean;
  readonly onClick?: () => void;
  readonly type?: "button" | "submit";
  /** 用在折叠按钮上，向读屏器说明它控制哪块内容 */
  readonly ariaExpanded?: boolean;
  readonly ariaControls?: string;
}

/** 纯图标按钮：统一由 label 兜住 aria-label，避免出现没有名字的按钮。 */
export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "icon-sm",
  className,
  disabled,
  onClick,
  type = "button",
  ariaExpanded,
  ariaControls,
}: IconButtonProps): React.JSX.Element {
  return <Button
    variant={variant}
    size={size}
    className={className}
    aria-label={label}
    aria-expanded={ariaExpanded}
    aria-controls={ariaControls}
    icon={icon}
    disabled={disabled}
    onClick={onClick}
    type={type}
  />;
}
