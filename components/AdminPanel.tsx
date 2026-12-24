"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { emailName } from "@/lib/activity";
import { formatAgo, formatPeriod } from "@/lib/format";
import { useNow, useSubmit, useToday } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import { isOut, loanStatus, StatusBadge } from "./StatusBadge";
import { EmptyHook } from "./ToolBoard";
import { ToolTile } from "./ToolSilhouette";
import { Button, buttonStyle, EmptyState, PageHeader, RowsSkeleton } from "./ui";

const listStyle = "divide-y divide-line overflow-hidden rounded-xl bg-surface ring-1 ring-line";

export function AdminPanel() {
  const profile = useQuery(api.users.me);
  if (!profile) return <RowsSkeleton />;
  // Convex refuses these queries to anyone else; this only avoids showing an error.
  if (profile.role !== "admin") {
    return (
      <EmptyState
        title="This page is for admins"
        action={
          <Link href="/tools" className={buttonStyle("primary")}>
            Go to the tool board
          </Link>
        }
      >
        Your account cannot open it.
      </EmptyState>
    );
  }
  return <AdminTabs />;
}

function AdminTabs() {
  const tab = useSearchParams().get("tab");
  const problems = useQuery(api.admin.listAutomationProblems);
  const problemCount = problems ? problems.failedEvents.length + problems.workflowErrors.length : 0;
  const tabs = [
    { id: null, href: "/admin", label: "Loans" },
    { id: "members", href: "/admin?tab=members", label: "Members" },
    { id: "automation", href: "/admin?tab=automation", label: "Automation", count: problemCount },
  ];
  const current = tabs.find(({ id }) => id === tab) ?? tabs[0];

  return (
    <>
      <PageHeader
        title="Admin"
        intro="To take a listing down, open it on the tool board and choose “Remove listing as admin”."
      />
      <nav aria-label="Admin sections" className="mb-6 flex gap-6 border-b border-line">
        {tabs.map(({ id, href, label, count = 0 }) => (
          <Link
            key={label}
            href={href}
            aria-current={id === current.id ? "page" : undefined}
            className="-mb-px flex min-h-11 items-center gap-2 border-b-3 border-transparent text-muted hover:text-ink aria-[current=page]:border-action aria-[current=page]:font-semibold aria-[current=page]:text-ink"
          >
            {label}
            {count > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-late-soft px-1.5 text-xs font-bold text-late">
                {count}
                <span className="sr-only"> problems</span>
              </span>
            )}
          </Link>
        ))}
      </nav>
      {current.id === "members" ? (
        <Members />
      ) : current.id === "automation" ? (
        <Automation problems={problems} />
      ) : (
        <Loans />
      )}
    </>
  );
}

function Loans() {
  const today = useToday();
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listLoans,
    {},
    { initialNumItems: 20 },
  );
  if (status === "LoadingFirstPage") return <RowsSkeleton rows={5} />;
  if (results.length === 0) {
    return (
      <EmptyState title="No loans yet" art={<EmptyHook />}>
        Every request in the neighborhood will show up here.
      </EmptyState>
    );
  }
  return (
    <>
      <ul className={listStyle}>
        {results.map((loan) => (
          <li key={loan._id}>
            <Link
              href={`/loans/${loan._id}`}
              className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 p-4 -outline-offset-3 hover:bg-sunken md:grid-cols-[auto_1.5fr_1.5fr_1fr_10rem] md:gap-x-6"
            >
              <span className="row-span-4 self-start md:row-span-1">
                <ToolTile category={loan.tool.category} out={isOut(loan, today)} />
              </span>
              <span className="font-bold wrap-anywhere">{loan.tool.name}</span>
              <span className="text-muted">
                {loan.lender.name} to {loan.borrower.name}
              </span>
              <span className="tabular-nums">{formatPeriod(loan.startDate, loan.endDate)}</span>
              <span>
                <StatusBadge {...loanStatus(loan, today)} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {status !== "Exhausted" && (
        <Button
          tone="quiet"
          className="mt-4"
          pending={status === "LoadingMore"}
          onClick={() => loadMore(20)}
        >
          Show more loans
        </Button>
      )}
    </>
  );
}

type Member = FunctionReturnType<typeof api.admin.listMembers>[number];

function Members() {
  const members = useQuery(api.admin.listMembers);
  if (!members) return <RowsSkeleton />;
  return (
    <>
      <p className="mb-4 max-w-prose text-muted">
        The Trusted Lender mark appears next to a lender’s name on the board. Give it to neighbors
        you know take good care of their tools.
      </p>
      <ul className={listStyle}>
        {members.map((member) => (
          <MemberRow key={member._id} member={member} />
        ))}
      </ul>
    </>
  );
}

function MemberRow({ member }: { member: Member }) {
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const { submit, pending } = useSubmit();
  const { _id, displayName, role, trustedLender } = member;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
      <div>
        <div className="font-bold">
          <LenderName name={displayName} trusted={trustedLender} />
        </div>
        <p className="text-muted">{role === "admin" ? "Admin" : "Member"}</p>
      </div>
      <Button
        tone="quiet"
        pending={pending}
        aria-label={`${trustedLender ? "Remove the Trusted Lender mark from" : "Mark as Trusted Lender:"} ${displayName}`}
        onClick={() =>
          void submit(() => setTrusted({ userId: _id, trusted: !trustedLender }), {
            success: trustedLender
              ? `${displayName} is no longer a Trusted Lender`
              : `${displayName} is now a Trusted Lender`,
            toastError: true,
          })
        }
      >
        {trustedLender ? "Remove mark" : "Mark as trusted"}
      </Button>
    </li>
  );
}

type Problems = FunctionReturnType<typeof api.admin.listAutomationProblems>;

function Automation({ problems }: { problems: Problems | undefined }) {
  const now = useNow();
  if (!problems) return <RowsSkeleton />;
  const { failedEvents, workflowErrors } = problems;
  if (failedEvents.length + workflowErrors.length === 0) {
    return (
      <EmptyState
        title="Every email went out"
        art={<CircleCheck aria-hidden className="size-14 text-good" strokeWidth={1.5} />}
      >
        If a notification, a reminder or an n8n workflow fails, it appears here with its cause.
      </EmptyState>
    );
  }
  return (
    <ul className={listStyle}>
      {failedEvents.map((event) => (
        <FailedEmail key={event._id} event={event} now={now} />
      ))}
      {workflowErrors.map((item) => (
        <li key={item._id} className="p-4">
          <Problem
            title={`Workflow “${item.workflow}” stopped at “${item.node}”`}
            cause={item.message}
            when={formatAgo(item.createdAt, now)}
          />
        </li>
      ))}
    </ul>
  );
}

function FailedEmail({ event, now }: { event: Problems["failedEvents"][number]; now: number }) {
  const retry = useMutation(api.admin.retryEvent);
  const { submit, pending } = useSubmit();
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
      <Problem
        title={`${emailName(event.type)} for ${event.toolName} was not sent`}
        cause={event.error}
        when={formatAgo(event.updatedAt, now)}
      />
      {event.type === "loan.overdue" ? (
        <p className="text-sm text-muted">The next daily run tries again.</p>
      ) : (
        <Button
          tone="quiet"
          pending={pending}
          onClick={() =>
            void submit(() => retry({ eventId: event._id }), {
              success: "Sending again",
              toastError: true,
            })
          }
        >
          Send again
        </Button>
      )}
    </li>
  );
}

function Problem({ title, cause, when }: { title: string; cause: string; when: string }) {
  return (
    <div className="min-w-0 flex-1 basis-64">
      <p className="font-bold wrap-anywhere">{title}</p>
      <p className="text-late wrap-anywhere">{cause}</p>
      <p className="text-sm text-muted">{when}</p>
    </div>
  );
}
