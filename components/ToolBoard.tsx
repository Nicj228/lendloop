"use client";

import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Search } from "lucide-react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, CATEGORY_LABELS } from "@/convex/lib/catalog";
import type { IsoDate } from "@/convex/lib/dates";
import { useBoardFilters, type BoardFilters } from "@/lib/boardFilters";
import { formatDay, plural } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import { loanStatus, StatusBadge, toolStatus } from "./StatusBadge";
import { CATEGORY_ICONS, ToolSilhouette } from "./ToolSilhouette";
import { Button, buttonStyle, EmptyState, LoadingShapes, PageHeader } from "./ui";

export type BoardTool = FunctionReturnType<typeof api.tools.browse>[number];

function matches(tool: BoardTool, { search, category, availableOnly }: BoardFilters) {
  const text = `${tool.name} ${tool.description}`.toLowerCase();
  return (
    text.includes(search.trim().toLowerCase()) &&
    (!category || tool.category === category) &&
    (!availableOnly || tool.availability.state === "available")
  );
}

export function ToolBoard() {
  const today = useToday();
  const tools = useQuery(api.tools.browse, { today });
  const { filters, setFilters } = useBoardFilters();
  const shown = tools?.filter((tool) => matches(tool, filters));

  return (
    <>
      <PageHeader title="Tool board" intro="Everything your neighbors lend. Pick a tool to ask for it." />
      {tools?.length !== 0 && (
        <FilterBar tools={tools ?? []} filters={filters} onChange={setFilters} />
      )}
      {!tools || !shown ? (
        <BoardSkeleton />
      ) : tools.length === 0 ? (
        <EmptyState
          title="The board is empty"
          art={<EmptyHook />}
          action={
            <Link href="/listings?new" className={buttonStyle("primary")}>
              List the first tool
            </Link>
          }
        >
          Someone has to go first. List something you own and rarely use, and your neighbors will
          see it here.
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState
          title="No tool matches"
          art={<EmptyHook />}
          action={
            <Button
              tone="quiet"
              onClick={() => setFilters({ search: "", category: undefined, availableOnly: false })}
            >
              Clear filters
            </Button>
          }
        >
          Try another word or category. New tools appear here as soon as they are listed.
        </EmptyState>
      ) : (
        <>
          <p role="status" className="mb-3 text-muted">
            {plural(shown.length, "tool")}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((tool) => (
              <li key={tool._id}>
                <ToolCard tool={tool} today={today} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export function EmptyHook() {
  return (
    <span className="flex size-20 items-center justify-center rounded-xl bg-board">
      <ToolSilhouette category="hand-tools" out className="size-12" />
    </span>
  );
}

type FilterBarProps = {
  tools: BoardTool[];
  filters: BoardFilters;
  onChange: (change: Partial<BoardFilters>) => void;
};

function FilterBar({ tools, filters, onChange }: FilterBarProps) {
  // Empty categories would only lead to dead ends.
  const used = CATEGORIES.filter(
    (category) => category === filters.category || tools.some((t) => t.category === category),
  );
  const chip =
    "inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-surface px-3.5 ring-1 ring-line ring-inset transition-colors hover:bg-sunken aria-pressed:bg-action aria-pressed:font-semibold aria-pressed:text-on-action aria-pressed:ring-action";
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="relative min-w-0 flex-1 basis-64 sm:max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Search tools"
            placeholder="Search tools"
            value={filters.search}
            onChange={(event) => onChange({ search: event.target.value })}
            className="min-h-11 w-full rounded-lg border border-control bg-surface pr-3 pl-10 placeholder:text-muted"
          />
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={filters.availableOnly}
            onChange={(event) => onChange({ availableOnly: event.target.checked })}
            className="size-5"
          />
          Available now
        </label>
      </div>
      <div
        role="group"
        aria-label="Category"
        className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        <button
          type="button"
          aria-pressed={!filters.category}
          onClick={() => onChange({ category: undefined })}
          className={chip}
        >
          All
        </button>
        {used.map((category) => {
          const Icon = CATEGORY_ICONS[category];
          return (
            <button
              key={category}
              type="button"
              aria-pressed={filters.category === category}
              onClick={() => onChange({ category })}
              className={chip}
            >
              <Icon aria-hidden className="size-4.5" />
              {CATEGORY_LABELS[category]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToolCard({ tool, today }: { tool: BoardTool; today: IsoDate }) {
  const { availability, myLoan } = tool;
  const out = availability.state === "on-loan";
  // Your own pending request or loan says more to you than the general state.
  const status =
    myLoan && (myLoan.status === "pending" || out)
      ? loanStatus(myLoan, today)
      : toolStatus(availability, today);
  return (
    <Link
      href={`/tools/${tool._id}`}
      className="flex h-full overflow-hidden rounded-xl bg-surface ring-1 ring-line transition-shadow duration-150 hover:ring-2 hover:ring-action"
    >
      <span className="flex w-22 shrink-0 sm:w-26 items-center justify-center bg-board">
        <ToolSilhouette category={tool.category} out={out} className="size-14" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start p-4">
        <span className="text-lg leading-snug font-bold wrap-anywhere">{tool.name}</span>
        <span className="mt-0.5 mb-4 text-muted">
          {tool.isMine ? "Your tool" : <LenderName {...tool.lender} />}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusBadge {...status} />
          {availability.state === "available" && availability.nextLoanStart && (
            <span className="text-sm text-muted">
              Booked from {formatDay(availability.nextLoanStart)}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

function BoardSkeleton() {
  return (
    <LoadingShapes>
      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex h-32 overflow-hidden rounded-xl bg-surface ring-1 ring-line">
            <div className="skeleton w-22 sm:w-26 rounded-none" />
            <div className="flex-1 space-y-2.5 p-4">
              <div className="skeleton h-5 w-3/4" />
              <div className="skeleton h-4 w-1/2" />
              <div className="skeleton mt-5 h-6 w-24" />
            </div>
          </div>
        ))}
      </div>
    </LoadingShapes>
  );
}
