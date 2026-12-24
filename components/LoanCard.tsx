"use client";

import { daysBetween } from "@/convex/lib/dates";
import type { LoanView } from "@/convex/lib/loanView";
import { formatAgo, formatPeriod, plural } from "@/lib/format";
import { useNow, useToday } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import { ToolSilhouette } from "./ToolSilhouette";

type Viewer = "borrower" | "lender" | "admin";
type Activity = LoanView["activity"][number];

const STATUS_LABELS: Record<LoanView["status"], string> = {
  pending: "Waiting for an answer",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};

function loanStatus({ status, startDate, endDate }: LoanView, today: string) {
  if (status !== "approved") {
    return {
      text: STATUS_LABELS[status],
      style: status === "pending" ? "bg-paint text-ink" : "bg-paper text-muted",
    };
  }
  if (endDate < today) {
    return {
      text: `${plural(daysBetween(endDate, today), "day")} overdue`,
      style: "bg-late text-white",
    };
  }
  const text = startDate > today ? "Approved" : endDate === today ? "Due today" : "On loan";
  return { text, style: "bg-good text-white" };
}

const MESSAGE_LABELS: Record<Activity["type"], string> = {
  "loan.requested": "Request notice",
  "loan.approved": "Approval notice",
  "loan.declined": "Decline notice",
  "loan.cancelled": "Cancellation notice",
  "loan.returned": "Return confirmation",
  "loan.overdue": "Reminder",
};

function activityText({ type, status, updatedAt }: Activity, now: number) {
  const label = MESSAGE_LABELS[type];
  if (status === "sent") return `${label} sent ${formatAgo(updatedAt, now)}`;
  if (status === "failed") return `${label} could not be sent`;
  return `${label} on its way`;
}

type Props = { loan: LoanView; viewer: Viewer; children?: React.ReactNode };

/** One loan, as seen by one of its parties or an admin. `children` holds the actions. */
export function LoanCard({ loan, viewer, children }: Props) {
  const today = useToday();
  const now = useNow();
  const status = loanStatus(loan, today);

  return (
    <li className="rounded-lg bg-white p-5 ring-1 ring-line">
      <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
        <ToolSilhouette
          category={loan.tool.category}
          out={loan.status === "approved"}
          className="size-11 shrink-0 text-board"
        />
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="text-lg font-bold wrap-anywhere">{loan.tool.name}</h3>
          <p>{formatPeriod(loan.startDate, loan.endDate)}</p>
          <p className="text-muted">
            {viewer !== "borrower" && <>Borrower: {loan.borrower.name}</>}
            {viewer === "admin" && <br />}
            {viewer !== "lender" && (
              <>
                Lender: <LenderName {...loan.lender} />
              </>
            )}
          </p>
        </div>
        <p className={`rounded-md px-3 py-1 font-semibold ${status.style}`}>{status.text}</p>
      </div>
      {loan.message && (
        <p className="mt-4 rounded-md bg-paper px-4 py-3 wrap-anywhere">{loan.message}</p>
      )}
      {loan.contactEmail && (
        <p className="mt-4">
          Contact the {viewer === "borrower" ? "lender" : "borrower"}:{" "}
          <a href={`mailto:${loan.contactEmail}`} className="font-semibold text-board underline">
            {loan.contactEmail}
          </a>
        </p>
      )}
      {children}
      {loan.activity.length > 0 && (
        <ul className="mt-4 border-t border-line pt-3 text-sm text-muted" aria-label="Notifications">
          {loan.activity.map((item) => (
            <li key={item._id} className={item.status === "failed" ? "text-late" : ""}>
              {activityText(item, now)}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
