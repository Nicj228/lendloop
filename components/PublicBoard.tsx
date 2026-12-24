"use client";

import { usePreloadedQuery, type Preloaded } from "convex/react";
import type { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS } from "@/convex/lib/catalog";
import { plural } from "@/lib/format";
import { ToolSilhouette } from "./ToolSilhouette";

const SHOWN = 15;

/** The live public list: names and categories only. */
export function PublicBoard({ preloaded }: { preloaded: Preloaded<typeof api.tools.listPublic> }) {
  const tools = usePreloadedQuery(preloaded);
  const hidden = tools.length - SHOWN;

  return (
    <section aria-labelledby="available">
      <h2 id="available" className="text-3xl font-bold text-on-board">
        {tools.length > 0
          ? `${plural(tools.length, "tool")} on the board today`
          : "The board is waiting for its first tool"}
      </h2>
      {tools.length === 0 ? (
        <p className="mt-3 max-w-md text-lg text-on-board-muted">
          Nothing is available right now. Sign in and hang up something you rarely use.
        </p>
      ) : (
        <ul className="mt-9 grid grid-cols-2 gap-x-6 gap-y-9 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {/* The query returns no ids on purpose, so position is the only key available. */}
          {tools.slice(0, SHOWN).map((tool, index) => (
            <li key={index}>
              <ToolSilhouette category={tool.category} className="size-14" />
              <p className="mt-3 text-lg leading-snug font-bold wrap-anywhere text-on-board">
                {tool.name}
              </p>
              <p className="text-on-board-muted">{CATEGORY_LABELS[tool.category]}</p>
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <p className="mt-9 text-lg text-on-board">And {hidden} more once you sign in.</p>
      )}
    </section>
  );
}
