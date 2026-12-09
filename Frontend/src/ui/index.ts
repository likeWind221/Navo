/* 组件层统一入口：页面只从 "@/ui" 取控件，不再直接写 <button>/<input> 的样式变体。
   Icon 是旧工作区原型专用的图标系统（reicon + 自绘），按明确路径 "@/ui/Icon" 引用。 */

export { cx } from "./cx";

export { Button } from "./Button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./Button";

export { IconButton } from "./IconButton";
export type { IconButtonProps } from "./IconButton";

export { Input } from "./Input";
export type { InputProps, InputSize } from "./Input";

export { Select } from "./Select";
export type { SelectOption, SelectProps } from "./Select";

export { Card } from "./Card";
export type { CardProps, CardVariant } from "./Card";

export { Badge } from "./Badge";
export type { BadgeProps, BadgeSize, BadgeVariant } from "./Badge";

export { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";

export { Dialog, DialogClose, DialogContent, DialogTrigger } from "./Dialog";

export { ToastProvider, useToast } from "./Toast";
export type { ToastOptions, ToastTone } from "./Toast";

export { Tooltip } from "./Tooltip";

export { Skeleton } from "./Skeleton";
export type { SkeletonProps } from "./Skeleton";
