import type { ReactNode } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./Button";

export interface IconButtonProps {
  readonly label: string;
  readonly icon: ReactNode;
  readonly variant?: ButtonVariant;
  readonly size?: Extract<ButtonSize, "icon-sm" | "icon" | "icon-lg">;
  readonly className?: string | undefined;
  readonly disabled?: boolean;
  readonly onClick?: () => void;
  readonly type?: "button" | "submit";
  readonly ariaExpanded?: boolean;
  readonly ariaControls?: string;
  readonly ariaCurrent?: "page" | undefined;
}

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
  ariaCurrent,
}: IconButtonProps): React.JSX.Element {
  return <Button
    variant={variant}
    size={size}
    className={className}
    aria-label={label}
    aria-expanded={ariaExpanded}
    aria-controls={ariaControls}
    aria-current={ariaCurrent}
    icon={icon}
    disabled={disabled}
    onClick={onClick}
    type={type}
  />;
}
