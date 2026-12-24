import {
  CookingPot,
  Drill,
  Hammer,
  Shovel,
  SprayCan,
  Tent,
  Toolbox,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/convex/lib/catalog";

const ICONS: Record<Category, LucideIcon> = {
  "power-tools": Drill,
  "hand-tools": Hammer,
  garden: Shovel,
  kitchen: CookingPot,
  camping: Tent,
  cleaning: SprayCan,
  other: Toolbox,
};

type Props = { category: Category; out?: boolean; className?: string };

/** Solid when the tool is on the board, a dashed outline when it is out. */
export function ToolSilhouette({ category, out = false, className = "" }: Props) {
  const Icon = ICONS[category];
  return (
    <Icon
      aria-hidden
      className={className}
      strokeWidth={out ? 0.9 : 1.5}
      strokeDasharray={out ? "1.8 1.8" : undefined}
      fill={out ? "none" : "currentColor"}
      fillOpacity={0.28}
    />
  );
}
