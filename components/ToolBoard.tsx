"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/convex/lib/catalog";
import { formatDay } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import { ToolDialog } from "./ToolDialog";
import { ToolSilhouette } from "./ToolSilhouette";
import { EmptyState, Loading, PageHeader } from "./ui";

export type BoardTool = FunctionReturnType<typeof api.tools.browse>[number];

export function availabilityText({ availability }: Pick<BoardTool, "availability">, today: string) {
  if (availability.state === "on-loan") {
    return availability.dueDate < today
      ? `Out, was due ${formatDay(availability.dueDate)}`
      : `Out until ${formatDay(availability.dueDate)}`;
  }
  return availability.nextLoanStart
    ? `Available until ${formatDay(availability.nextLoanStart)}`
    : "Available";
}

export function ToolBoard() {
  const today = useToday();
  const [category, setCategory] = useState<Category>();
  const [selectedId, setSelectedId] = useState<string>();
  const tools = useQuery(api.tools.browse, { today, category });
  const selected = tools?.find((tool) => tool._id === selectedId);

  return (
    <>
      <PageHeader title="Tool board" />
      <CategoryFilter selected={category} onSelect={setCategory} />
      {!tools ? (
        <Loading />
      ) : tools.length === 0 ? (
        <EmptyState title="Nothing here yet">
          Neighbors have not listed anything in this category. If you own something that fits, add
          it from My listings.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool._id}>
              <BoardTile tool={tool} today={today} onOpen={() => setSelectedId(tool._id)} />
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <ToolDialog tool={selected} today={today} onClose={() => setSelectedId(undefined)} />
      )}
    </>
  );
}

type FilterProps = { selected?: Category; onSelect: (category?: Category) => void };

function CategoryFilter({ selected, onSelect }: FilterProps) {
  const options = [undefined, ...CATEGORIES];
  return (
    <div role="group" aria-label="Filter by category" className="mb-6 flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option ?? "all"}
          type="button"
          aria-pressed={selected === option}
          onClick={() => onSelect(option)}
          className="min-h-11 cursor-pointer rounded-md bg-white px-4 ring-1 ring-line ring-inset hover:ring-ink aria-pressed:bg-ink aria-pressed:font-semibold aria-pressed:text-white aria-pressed:ring-ink"
        >
          {option ? CATEGORY_LABELS[option] : "All tools"}
        </button>
      ))}
    </div>
  );
}

type TileProps = { tool: BoardTool; today: string; onOpen: () => void };

function BoardTile({ tool, today, onOpen }: TileProps) {
  const out = tool.availability.state === "on-loan";
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full cursor-pointer overflow-hidden rounded-lg bg-white text-left ring-1 ring-line hover:ring-2 hover:ring-board"
    >
      <span className="pegboard flex w-28 shrink-0 items-center justify-center self-stretch">
        <ToolSilhouette
          category={tool.category}
          out={out}
          className={`size-16 ${out ? "text-white/80" : "text-paint"}`}
        />
      </span>
      <span className="flex min-w-0 flex-col p-4">
        <span className="font-display text-lg leading-tight font-bold wrap-anywhere">
          {tool.name}
        </span>
        <span className="mt-1 text-muted">
          {tool.isMine ? "Your tool" : <LenderName {...tool.lender} />}
        </span>
        <span className={`mt-auto pt-3 font-semibold ${out ? "text-muted" : "text-good"}`}>
          {availabilityText(tool, today)}
        </span>
      </span>
    </button>
  );
}
