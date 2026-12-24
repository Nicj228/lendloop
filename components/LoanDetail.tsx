"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { LoanView } from "@/convex/lib/loanView";
import { describeEvent } from "@/lib/activity";
import { formatPeriod, loanLength } from "@/lib/format";
import { useToday } from "@/lib/hooks";
import { EmailStatus } from "./EmailStatus";
import { LenderName } from "./LenderName";
import { LoanActions } from "./LoanActions";
import { isOut, loanStatus, StatusBadge } from "./StatusBadge";
import { ToolTile } from "./ToolSilhouette";
import { BackLink, DetailSkeleton, linkStyle } from "./ui";

const BACK = {
  borrower: { href: "/requests", label: "My requests" },
  lender: { href: "/incoming", label: "Incoming requests" },
  admin: { href: "/admin", label: "All loans" },
};

export function LoanDetail({ loanId }: { loanId: string }) {
  const today = useToday();
  const result = useQuery(api.loans.get, { loanId: loanId as Id<"loans"> });
  if (!result) return <DetailSkeleton />;

  const { loan, viewer } = result;
  const back = BACK[viewer];
  return (
    <>
      <BackLink href={back.href}>{back.label}</BackLink>
      <div className="mb-8 flex items-center gap-5">
        <ToolTile category={loan.tool.category} out={isOut(loan, today)} size="lg" />
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-4xl">
            {loan.tool.name}
          </h1>
          <div className="mt-2.5">
            <StatusBadge {...loanStatus(loan, today)} />
          </div>
        </div>
      </div>
      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Facts loan={loan} viewer={viewer} />
          {viewer !== "admin" && <LoanActions loan={loan} viewer={viewer} />}
        </div>
        <Timeline loan={loan} />
      </div>
    </>
  );
}

function Facts({ loan, viewer }: { loan: LoanView; viewer: keyof typeof BACK }) {
  const facts: [string, React.ReactNode][] = [
    [
      "Days",
      `${formatPeriod(loan.startDate, loan.endDate)}, ${loanLength(loan.startDate, loan.endDate)}`,
    ],
    ["Lender", viewer === "lender" ? "You" : <LenderName key="lender" {...loan.lender} />],
    ["Borrower", viewer === "borrower" ? "You" : loan.borrower.name],
  ];
  if (loan.message) facts.push(["Message", loan.message]);
  if (loan.contactEmail) {
    facts.push([
      "Contact",
      <a key="contact" href={`mailto:${loan.contactEmail}`} className={linkStyle}>
        {loan.contactEmail}
      </a>,
    ]);
  } else if (loan.status === "pending" && viewer !== "admin") {
    facts.push(["Contact", "You see each other’s email once the loan is approved."]);
  }
  return (
    <dl className="divide-y divide-line border-y border-line">
      {facts.map(([term, detail]) => (
        <div key={term} className="grid grid-cols-[6.5rem_1fr] py-3">
          <dt className="text-muted">{term}</dt>
          <dd className="wrap-anywhere">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Every step of the loan with the email it triggered, newest first. */
function Timeline({ loan }: { loan: LoanView }) {
  return (
    <section
      aria-labelledby="activity"
      className="rounded-xl bg-surface p-5 ring-1 ring-line sm:p-6"
    >
      <h2 id="activity" className="text-xl font-bold">
        Activity
      </h2>
      <p className="mt-1 text-sm text-muted">Emails go out automatically at each step.</p>
      <ol className="mt-5">
        {loan.activity.map((item) => (
          <li key={item._id} className="group relative pb-6 pl-7 last:pb-0">
            <span
              aria-hidden
              className="absolute top-2 bottom-[-0.5rem] left-[5px] w-0.5 bg-line group-last:hidden"
            />
            <span
              aria-hidden
              className={`absolute top-1.5 left-0 size-3 rounded-full ${item.type === "loan.overdue" ? "bg-late" : "bg-action"}`}
            />
            <p className="font-semibold">{describeEvent(item, loan)}</p>
            <div className="mt-1">
              <EmailStatus item={item} loan={loan} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
