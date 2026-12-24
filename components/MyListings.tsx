"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/convex/lib/catalog";
import type { IsoDate } from "@/convex/lib/dates";
import { formatDay, plural } from "@/lib/format";
import { useSubmit, useToday } from "@/lib/hooks";
import { ListingDialog } from "./ListingDialog";
import { StatusBadge, toolStatus } from "./StatusBadge";
import { EmptyHook } from "./ToolBoard";
import { ToolTile } from "./ToolSilhouette";
import {
  Button,
  buttonStyle,
  ConfirmDialog,
  Dialog,
  EmptyState,
  linkStyle,
  PageHeader,
  RowsSkeleton,
} from "./ui";

export type Listing = FunctionReturnType<typeof api.tools.listMine>[number];

export function MyListings() {
  const today = useToday();
  const tools = useQuery(api.tools.listMine, { today });
  // "/listings?new" opens the form directly, from the empty tool board.
  const openForm = useSearchParams().has("new");
  const [editing, setEditing] = useState<Listing | "new" | undefined>(openForm ? "new" : undefined);
  const [removing, setRemoving] = useState<Listing>();

  const addButton = (
    <Button tone="paint" onClick={() => setEditing("new")}>
      <Plus aria-hidden className="size-5" />
      List a tool
    </Button>
  );

  return (
    <>
      <PageHeader title="My listings" intro="The tools you lend. You approve every loan.">
        {tools && tools.length > 0 && addButton}
      </PageHeader>
      {!tools ? (
        <RowsSkeleton />
      ) : tools.length === 0 ? (
        <EmptyState title="You have not listed anything yet" art={<EmptyHook />} action={addButton}>
          Think of the drill you use twice a year. List it, and you decide who borrows it and when.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-xl bg-surface ring-1 ring-line">
          {tools.map((tool) => (
            <ListingRow
              key={tool._id}
              tool={tool}
              today={today}
              onEdit={() => setEditing(tool)}
              onRemove={() => setRemoving(tool)}
            />
          ))}
        </ul>
      )}
      {editing && (
        <ListingDialog
          listing={editing === "new" ? undefined : editing}
          onClose={() => {
            setEditing(undefined);
            if (openForm) window.history.replaceState(null, "", "/listings");
          }}
        />
      )}
      {removing && <RemoveDialog listing={removing} onClose={() => setRemoving(undefined)} />}
    </>
  );
}

type RowProps = { tool: Listing; today: IsoDate; onEdit: () => void; onRemove: () => void };

function ListingRow({ tool, today, onEdit, onRemove }: RowProps) {
  const { availability, pendingRequests } = tool;
  return (
    <li className="flex gap-4 p-4 sm:gap-5 sm:p-5">
      <ToolTile category={tool.category} out={availability.state === "on-loan"} />
      <div className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="font-sans text-lg leading-snug font-bold wrap-anywhere">{tool.name}</h2>
            <StatusBadge {...toolStatus(availability, today)} />
          </div>
          <p className="text-muted">
            {CATEGORY_LABELS[tool.category]}, {CONDITION_LABELS[tool.condition].toLowerCase()}
            {availability.state === "available" &&
              availability.nextLoanStart &&
              `. Booked from ${formatDay(availability.nextLoanStart)}`}
          </p>
          {pendingRequests > 0 && (
            <p>
              <Link href="/incoming" className={linkStyle}>
                {plural(pendingRequests, "request")} waiting for your answer
              </Link>
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button tone="quiet" aria-label={`Edit ${tool.name}`} onClick={onEdit}>
            Edit
          </Button>
          <Button tone="danger" aria-label={`Remove ${tool.name}`} onClick={onRemove}>
            Remove
          </Button>
        </div>
      </div>
    </li>
  );
}

function RemoveDialog({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const remove = useMutation(api.tools.remove);
  const { submit, pending, error } = useSubmit();
  const { name, availability, pendingRequests } = listing;

  // Convex refuses this case, so say what to do instead of offering a button that fails.
  if (availability.state === "on-loan" || availability.nextLoanStart) {
    return (
      <Dialog title={`${name} is promised to someone`} onClose={onClose}>
        <p className="mb-5 text-muted">
          Mark the loan returned, or cancel it if it has not started. Then you can remove the
          listing.
        </p>
        <div className="flex justify-end">
          <Link href="/incoming" className={buttonStyle("primary")}>
            See its loans
          </Link>
        </div>
      </Dialog>
    );
  }
  return (
    <ConfirmDialog
      title={`Remove ${name}?`}
      body={
        pendingRequests > 0
          ? `It disappears from the board, and ${plural(pendingRequests, "waiting request")} will be declined.`
          : "It disappears from the board. Past loans stay in your history."
      }
      confirmLabel="Remove listing"
      cancelLabel="Keep listing"
      pending={pending}
      error={error}
      onClose={onClose}
      onConfirm={async () => {
        const removed = await submit(() => remove({ toolId: listing._id }), {
          success: `${name} removed`,
        });
        if (removed) onClose();
      }}
    />
  );
}
