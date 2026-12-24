"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { IsoDate } from "@/convex/lib/dates";
import type { LoanView } from "@/convex/lib/loanView";
import { formatPeriod } from "@/lib/format";
import { useSubmit, useToday } from "@/lib/hooks";
import { Button, ConfirmDialog, type Confirmation } from "./ui";

type ActionName = "approve" | "decline" | "cancel" | "markReturned";

type Action = {
  name: ActionName;
  label: string;
  success: string;
  tone?: "quiet";
  /** Asked first when the step cannot be undone. */
  confirm?: Confirmation;
};

type Party = "borrower" | "lender";

/** The actions this person can take now. Convex enforces the same rules again. */
function availableActions(loan: LoanView, viewer: Party, today: IsoDate): Action[] {
  const { tool, borrower, lender, status } = loan;
  const other = viewer === "lender" ? borrower.name : lender.name;
  const period = formatPeriod(loan.startDate, loan.endDate);
  const started = loan.startDate <= today;

  if (status === "pending" && viewer === "lender") {
    const decline: Action = {
      name: "decline",
      label: "Decline",
      success: `Declined. We are telling ${other}`,
      tone: "quiet",
      confirm: {
        title: `Decline ${other}’s request?`,
        body: `${other} gets an email saying that ${tool.name} is not available ${period}.`,
        confirmLabel: "Decline request",
        cancelLabel: "Go back",
      },
    };
    // Convex refuses to approve days that are already over.
    if (loan.endDate < today) return [decline];
    return [
      { name: "approve", label: "Approve", success: `Approved. We are telling ${other}` },
      decline,
    ];
  }
  if (status === "pending") {
    return [
      {
        name: "cancel",
        label: "Cancel request",
        success: "Request cancelled",
        tone: "quiet",
        confirm: {
          title: "Cancel this request?",
          body: `You no longer need ${tool.name} ${period}. You can ask again later.`,
          confirmLabel: "Cancel request",
          cancelLabel: "Keep request",
        },
      },
    ];
  }
  if (status === "approved" && !started) {
    return [
      {
        name: "cancel",
        label: "Cancel loan",
        success: `Loan cancelled. We are telling ${other}`,
        tone: "quiet",
        confirm: {
          title: "Cancel this loan?",
          body: `${other} is counting on it for ${period} and gets an email about the change.`,
          confirmLabel: "Cancel loan",
          cancelLabel: "Keep loan",
        },
      },
    ];
  }
  if (status === "approved" && viewer === "lender") {
    return [
      {
        name: "markReturned",
        label: "Mark returned",
        success: `${tool.name} is back on the board`,
        confirm: {
          title: `Is ${tool.name} back?`,
          body: `This closes the loan, stops reminders to ${other} and puts the tool back on the board.`,
          confirmLabel: "Yes, it is back",
          cancelLabel: "Not yet",
          tone: "primary",
        },
      },
    ];
  }
  return [];
}

export function LoanActions({ loan, viewer }: { loan: LoanView; viewer: Party }) {
  const today = useToday();
  const { submit, pending, error } = useSubmit();
  const [asking, setAsking] = useState<Action>();
  const [running, setRunning] = useState<ActionName>();
  const mutations: Record<ActionName, ReturnType<typeof useMutation<typeof api.loans.approve>>> = {
    approve: useMutation(api.loans.approve),
    decline: useMutation(api.loans.decline),
    cancel: useMutation(api.loans.cancel),
    markReturned: useMutation(api.loans.markReturned),
  };

  async function run({ name, success, confirm }: Action) {
    setRunning(name);
    const done = await submit(() => mutations[name]({ loanId: loan._id }), {
      success,
      toastError: !confirm,
    });
    if (done) setAsking(undefined);
  }

  const actions = availableActions(loan, viewer, today);
  return (
    <>
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.name}
              tone={action.tone}
              disabled={pending}
              pending={pending && !asking && running === action.name}
              onClick={() => (action.confirm ? setAsking(action) : void run(action))}
            >
              {action.label}
            </Button>
          ))}
        </div>
      )}
      {asking?.confirm && (
        <ConfirmDialog
          {...asking.confirm}
          pending={pending}
          error={error}
          onConfirm={() => void run(asking)}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  );
}
