"use client";

import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { LoanView } from "@/convex/lib/loanView";
import { useSubmit, useToday } from "@/lib/hooks";
import { Button, ErrorText } from "./ui";

type Props = { loan: LoanView; viewer: "borrower" | "lender" };

/** The actions this person can take now. Convex enforces the same rules again. */
export function LoanActions({ loan, viewer }: Props) {
  const today = useToday();
  const { submit, pending, error } = useSubmit();
  const approve = useMutation(api.loans.approve);
  const decline = useMutation(api.loans.decline);
  const cancel = useMutation(api.loans.cancel);
  const markReturned = useMutation(api.loans.markReturned);

  const run = (action: typeof approve) => () => void submit(() => action({ loanId: loan._id }));
  const started = loan.startDate <= today;
  const isLender = viewer === "lender";

  const buttons: React.ReactNode[] = [];
  if (loan.status === "pending" && isLender) {
    buttons.push(
      <Button key="approve" disabled={pending} onClick={run(approve)}>
        Approve
      </Button>,
      <Button key="decline" tone="quiet" disabled={pending} onClick={run(decline)}>
        Decline
      </Button>,
    );
  } else if (loan.status === "approved" && started && isLender) {
    buttons.push(
      <Button key="return" disabled={pending} onClick={run(markReturned)}>
        Mark returned
      </Button>,
    );
  } else if (loan.status === "pending" || (loan.status === "approved" && !started)) {
    buttons.push(
      <Button key="cancel" tone="quiet" disabled={pending} onClick={run(cancel)}>
        {loan.status === "pending" ? "Cancel request" : "Cancel loan"}
      </Button>,
    );
  }

  if (buttons.length === 0) return null;
  return (
    <div className="mt-4 space-y-3">
      <ErrorText>{error}</ErrorText>
      <div className="flex gap-2">{buttons}</div>
    </div>
  );
}
