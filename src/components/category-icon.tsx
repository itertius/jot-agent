import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Bus,
  Circle,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  type LucideIcon,
  Receipt,
  Repeat,
  ShoppingBag,
  ShoppingBasket,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "arrow-down-left": ArrowDownLeft,
  "arrow-up-right": ArrowUpRight,
  briefcase: Briefcase,
  bus: Bus,
  circle: Circle,
  "gamepad-2": Gamepad2,
  gift: Gift,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  home: Home,
  laptop: Laptop,
  receipt: Receipt,
  repeat: Repeat,
  "shopping-bag": ShoppingBag,
  "shopping-basket": ShoppingBasket,
  utensils: Utensils,
};

export const ICON_NAMES = Object.keys(ICONS);

export function colorVar(color: string | null | undefined) {
  return /^chart-[1-5]$/.test(color ?? "") ? `var(--${color})` : "var(--chart-5)";
}

export function CategoryIcon({
  icon,
  color,
  className,
}: {
  icon?: string | null;
  color?: string | null;
  className?: string;
}) {
  const Icon = ICONS[icon ?? "circle"] ?? Circle;
  return (
    <span
      className={cn("inline-flex size-8 shrink-0 items-center justify-center rounded-full", className)}
      style={{ backgroundColor: `color-mix(in srgb, ${colorVar(color)} 18%, transparent)`, color: colorVar(color) }}
    >
      <Icon className="size-4" />
    </span>
  );
}
