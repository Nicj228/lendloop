"use client";

import { usePreloadedQuery, type Preloaded } from "convex/react";
import type { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS } from "@/convex/lib/catalog";
import { ToolSilhouette } from "./ToolSilhouette";

/** The live public list: names and categories only. */
export function PublicBoard({ preloaded }: { preloaded: Preloaded<typeof api.tools.listPublic> }) {
  const tools = usePreloadedQuery(preloaded);

  if (tools.length === 0) {
    return (
      <p className="max-w-md text-lg text-white">
        The board is empty right now. Sign in and hang up the first tool.
      </p>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
      {/* The query returns no ids on purpose, so position is the only key available. */}
      {tools.map((tool, index) => (
        <li key={index}>
          <ToolSilhouette category={tool.category} className="size-20 text-paint" />
          <p className="mt-3 text-lg leading-snug font-bold text-white">{tool.name}</p>
          <p className="text-[#c9dcec]">{CATEGORY_LABELS[tool.category]}</p>
        </li>
      ))}
    </ul>
  );
}
