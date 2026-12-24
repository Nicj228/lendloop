"use client";

import Link from "next/link";
import type { IsoDate } from "@/convex/lib/dates";
import type { LoanView } from "@/convex/lib/loanView";
import { formatPeriod, loanLength } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { EmailStatus } from "./EmailStatus";
import { LenderName } from "./LenderName";
import { LoanActions } from "./LoanActions";
import { isOut, isOverdue, loanStatus, StatusBadge } from "./StatusBadge";
import { ToolTile } from "./ToolSilhouette";
import { linkStyle } from "./ui";

type Party = "borrower" | "lender";
type Props = { loans: LoanView[]; viewer: Party };

/** Most urgent first. A loan belongs to the first group that accepts it. */
function groupLoans(loans: LoanView[], viewer: Party, today: IsoDate) {
  const overdue = loans.filter((loan) => isOverdue(loan, today));
  const pending = loans.filter((loan) => loan.status === "pending");
  const approved = loans
    .filter((loan) => loan.status === "approved" && !isOverdue(loan, today))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = loans.filter((loan) => loan.status !== "pending" && loan.status !== "approved");
  return [
    { title: "Overdue", loans: overdue },
    {
      title: viewer === "lender" ? "Waiting for your answer" : "Waiting for an answer",
      loans: pending,
    },
    { title: "Agreed", loans: approved },
    { title: "Past", loans: past },
  ].filter((group) => group.loans.length > 0);
}

export function LoanList({ loans, viewer }: Props) {
  const today = useToday();
  return (
    <div className="space-y-10">
      {groupLoans(loans, viewer, today).map((group) => (
        <section key={group.title}>
          <h2 className="mb-3 text-xl font-bold">{group.title}</h2>
          <ul className="divide-y divide-line rounded-xl bg-surface ring-1 ring-line">
            {group.loans.map((loan) => (
              <LoanRow key={loan._id} loan={loan} viewer={viewer} today={today} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function LoanRow({ loan, viewer, today }: { loan: LoanView; viewer: Party; today: IsoDate }) {
  const latest = loan.activity[0];
  return (
    <li className="flex gap-4 p-4 sm:gap-5 sm:p-5">
      <ToolTile category={loan.tool.category} out={isOut(loan, today)} />
      <div className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="text-lg leading-snug font-bold wrap-anywhere">
              <Link
                href={`/loans/${loan._id}`}
                className="underline decoration-line decoration-2 underline-offset-4 hover:decoration-action"
              >
                {loan.tool.name}
              </Link>
            </h3>
            <StatusBadge {...loanStatus(loan, today)} />
          </div>
          <p>
            {formatPeriod(loan.startDate, loan.endDate)}, {loanLength(loan.startDate, loan.endDate)}
          </p>
          <div className="text-muted">
            {viewer === "lender" ? (
              <>For {loan.borrower.name}</>
            ) : (
              <span className="inline-flex flex-wrap gap-x-1">
                From <LenderName {...loan.lender} />
              </span>
            )}
          </div>
          {loan.message && loan.status === "pending" && (
            <p className="max-w-prose wrap-anywhere">“{loan.message}”</p>
          )}
          {loan.contactEmail && (
            <p>
              <a href={`mailto:${loan.contactEmail}`} className={`wrap-anywhere ${linkStyle}`}>
                {loan.contactEmail}
              </a>
            </p>
          )}
          {latest && <EmailStatus item={latest} loan={loan} />}
        </div>
        <div className="shrink-0 empty:hidden">
          <LoanActions loan={loan} viewer={viewer} />
        </div>
      </div>
    </li>
  );
}
