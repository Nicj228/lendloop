"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/convex/lib/catalog";
import type { IsoDate } from "@/convex/lib/dates";
import { formatPeriod } from "@/lib/format";
import { useSubmit, useToday } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import { RequestForm } from "./RequestForm";
import { loanStatus, StatusBadge, toolStatus } from "./StatusBadge";
import { EmptyHook, type BoardTool } from "./ToolBoard";
import { ToolTile } from "./ToolSilhouette";
import { BackLink, Button, buttonStyle, ConfirmDialog, DetailSkeleton, EmptyState } from "./ui";

export function ToolDetail({ toolId }: { toolId: string }) {
  const today = useToday();
  const tool = useQuery(api.tools.get, { toolId: toolId as Id<"tools">, today });
  const profile = useQuery(api.users.me);

  return (
    <>
      <BackLink href="/tools">Tool board</BackLink>
      {tool === undefined ? (
        <DetailSkeleton />
      ) : tool === null ? (
        <EmptyState
          title="This tool is no longer listed"
          art={<EmptyHook />}
          action={
            <Link href="/tools" className={buttonStyle("primary")}>
              See what is on the board
            </Link>
          }
        >
          Its owner took it down. A neighbor may have something similar.
        </EmptyState>
      ) : (
        <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1fr_24rem]">
          <div>
            <div className="flex items-center gap-5">
              <ToolTile category={tool.category} out={tool.availability.state === "on-loan"} size="lg" />
              <div className="min-w-0">
                <h1 className="text-3xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-4xl">
                  {tool.name}
                </h1>
                <div className="mt-2.5">
                  <StatusBadge {...toolStatus(tool.availability, today)} />
                </div>
              </div>
            </div>
            {tool.description && (
              <p className="mt-7 max-w-prose text-lg leading-relaxed wrap-anywhere">
                {tool.description}
              </p>
            )}
            <Facts tool={tool} />
            {profile?.role === "admin" && !tool.isMine && <AdminRemoval tool={tool} />}
          </div>
          <div className="rounded-xl bg-surface p-5 ring-1 ring-line sm:p-6">
            <NextStep tool={tool} today={today} />
          </div>
        </div>
      )}
    </>
  );
}

function Facts({ tool }: { tool: BoardTool }) {
  const facts: [string, React.ReactNode][] = [
    ["Lender", tool.isMine ? "You" : <LenderName key="lender" {...tool.lender} />],
    ["Category", CATEGORY_LABELS[tool.category]],
    ["Condition", CONDITION_LABELS[tool.condition]],
    [
      "Booked",
      tool.bookedPeriods.length === 0
        ? "Free on every day"
        : tool.bookedPeriods.map((p) => formatPeriod(p.startDate, p.endDate)).join(", "),
    ],
  ];
  return (
    <dl className="mt-7 divide-y divide-line border-y border-line">
      {facts.map(([term, detail]) => (
        <div key={term} className="grid grid-cols-[7rem_1fr] py-3">
          <dt className="text-muted">{term}</dt>
          <dd>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What this person can do with this tool right now. */
function NextStep({ tool, today }: { tool: BoardTool; today: IsoDate }) {
  if (tool.isMine) {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold">This is your tool</h2>
        <p className="text-muted">Edit it, or answer the neighbors who asked for it.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/listings" className={buttonStyle("primary")}>
            My listings
          </Link>
          <Link href="/incoming" className={buttonStyle("quiet")}>
            Incoming requests
          </Link>
        </div>
      </div>
    );
  }
  if (tool.myLoan?.status === "pending") {
    const { _id, startDate, endDate } = tool.myLoan;
    return (
      <div className="space-y-4">
        <StatusBadge {...loanStatus(tool.myLoan, today)} />
        <h2 className="text-xl font-bold">You asked for {formatPeriod(startDate, endDate)}</h2>
        <p className="text-muted">
          {tool.lender.name} has your request. You get an email as soon as they answer.
        </p>
        <Link href={`/loans/${_id}`} className={buttonStyle("primary", "w-full")}>
          View your request
        </Link>
      </div>
    );
  }
  return (
    <>
      {tool.myLoan && (
        <Link
          href={`/loans/${tool.myLoan._id}`}
          className="mb-6 flex min-h-11 items-center justify-between gap-3 rounded-lg bg-sunken px-3 py-2 font-semibold hover:underline"
        >
          Your loan, {formatPeriod(tool.myLoan.startDate, tool.myLoan.endDate)}
          <StatusBadge {...loanStatus(tool.myLoan, today)} />
        </Link>
      )}
      <RequestForm tool={tool} today={today} />
    </>
  );
}

function AdminRemoval({ tool }: { tool: BoardTool }) {
  const router = useRouter();
  const removeTool = useMutation(api.admin.removeTool);
  const { submit, pending, error } = useSubmit();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mt-8">
      <Button tone="danger" onClick={() => setConfirming(true)}>
        Remove listing as admin
      </Button>
      {confirming && (
        <ConfirmDialog
          title={`Remove ${tool.name}?`}
          body={`It disappears from the board and pending requests are declined. ${tool.lender.name} cannot undo this.`}
          confirmLabel="Remove listing"
          cancelLabel="Keep listing"
          pending={pending}
          error={error}
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            const removed = await submit(() => removeTool({ toolId: tool._id }), {
              success: `${tool.name} removed`,
            });
            if (removed) router.replace("/tools");
          }}
        />
      )}
    </div>
  );
}
