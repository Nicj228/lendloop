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

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  "power-tools": Drill,
  "hand-tools": Hammer,
  garden: Shovel,
  kitchen: CookingPot,
  camping: Tent,
  cleaning: SprayCan,
  other: Toolbox,
};

type Props = { category: Category; out?: boolean; className?: string };

/** A painted tool when it hangs on the board, only its outline when it is out. */
export function ToolSilhouette({ category, out = false, className = "" }: Props) {
  const Icon = CATEGORY_ICONS[category];
  if (out) {
    return (
      <Icon
        aria-hidden
        className={`text-on-board/85 ${className}`}
        strokeWidth={1}
        strokeDasharray="1.8 2"
      />
    );
  }
  return (
    <span aria-hidden className={`relative inline-block ${className}`}>
      <Icon
        className="absolute inset-0 size-full text-paint"
        strokeWidth={3}
        fill="currentColor"
      />
      <Icon className="absolute inset-0 size-full text-board" strokeWidth={1} />
    </span>
  );
}

const TILE_SIZES = { sm: "size-14 rounded-lg", lg: "size-20 rounded-xl sm:size-24" };
const ICON_SIZES = { sm: "size-8", lg: "size-12 sm:size-14" };

/** The silhouette on its own piece of board. Identifies a tool everywhere in the app. */
export function ToolTile({
  size = "sm",
  ...tool
}: Pick<Props, "category" | "out"> & { size?: "sm" | "lg" }) {
  return (
    <span className={`flex shrink-0 items-center justify-center bg-board ${TILE_SIZES[size]}`}>
      <ToolSilhouette {...tool} className={ICON_SIZES[size]} />
    </span>
  );
}
