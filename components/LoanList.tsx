"use client";

import type { LoanView } from "@/convex/lib/loanView";
import { LoanActions } from "./LoanActions";
import { LoanCard } from "./LoanCard";

const GROUPS: { title: string; statuses: LoanView["status"][] }[] = [
  { title: "Waiting for an answer", statuses: ["pending"] },
  { title: "Approved", statuses: ["approved"] },
  { title: "Past", statuses: ["returned", "declined", "cancelled"] },
];

type Props = { loans: LoanView[]; viewer: "borrower" | "lender" };

export function LoanList({ loans, viewer }: Props) {
  return GROUPS.map(({ title, statuses }) => {
    const group = loans.filter((loan) => statuses.includes(loan.status));
    if (group.length === 0) return null;
    return (
      <section key={title} className="mb-10">
        <h2 className="mb-4 text-2xl font-bold">{title}</h2>
        <ul className="space-y-3">
          {group.map((loan) => (
            <LoanCard key={loan._id} loan={loan} viewer={viewer}>
              <LoanActions loan={loan} viewer={viewer} />
            </LoanCard>
          ))}
        </ul>
      </section>
    );
  });
}
