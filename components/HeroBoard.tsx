import type { Category } from "@/convex/lib/catalog";
import { ToolSilhouette } from "./ToolSilhouette";

const HANGING: { category: Category; place: string }[] = [
  { category: "power-tools", place: "top-[4%] left-[2%] w-[36%]" },
  { category: "garden", place: "top-[0%] right-[6%] w-[34%]" },
  { category: "kitchen", place: "bottom-[4%] left-[6%] w-[31%]" },
  { category: "hand-tools", place: "bottom-[2%] right-[2%] w-[30%]" },
];

/** Decorative: a tent comes back and fills the outline it had left on the board. */
export function HeroBoard() {
  return (
    <div aria-hidden className="relative mx-auto aspect-square w-full max-w-md">
      {HANGING.map(({ category, place }) => (
        <ToolSilhouette key={category} category={category} className={`!absolute aspect-square ${place}`} />
      ))}
      <div className="absolute top-[35%] left-[35%] aspect-square w-[34%]">
        <ToolSilhouette category="camping" out className="absolute inset-0 size-full" />
        <ToolSilhouette category="camping" className="tool-returns !absolute inset-0 size-full" />
      </div>
    </div>
  );
}
