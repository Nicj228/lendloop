import type { LoanView } from "@/convex/lib/loanView";
import { formatAgo } from "./format";

type Activity = LoanView["activity"][number];
export type EventType = Activity["type"];

const EMAIL_NAMES: Record<EventType, string> = {
  "loan.requested": "Request email",
  "loan.approved": "Approval email",
  "loan.declined": "Answer email",
  "loan.cancelled": "Cancellation email",
  "loan.returned": "Return email",
  "loan.overdue": "Reminder",
};

export const emailName = (type: EventType) => EMAIL_NAMES[type];

/** "Reminder to Ben sent 2 days ago" */
export function describeEmail(item: Activity, loan: LoanView, now: number): string {
  const email = `${emailName(item.type)} to ${loan[item.recipient].name}`;
  if (item.status === "sent") return `${email} sent ${formatAgo(item.updatedAt, now)}`;
  if (item.status === "failed") return `${email} could not be sent`;
  return `${email} on its way`;
}

/** What happened to the loan at the moment this email was triggered. */
export function describeEvent({ type, recipient }: Activity, loan: LoanView): string {
  const lender = loan.lender.name;
  const borrower = loan.borrower.name;
  switch (type) {
    case "loan.requested":
      return `${borrower} asked for these days`;
    case "loan.approved":
      return `${lender} approved the request`;
    case "loan.declined":
      return "The request was declined";
    case "loan.cancelled":
      // The person who cancels already knows, so the email goes to the other one.
      return `${recipient === "lender" ? borrower : lender} cancelled`;
    case "loan.returned":
      return `${lender} confirmed the return`;
    case "loan.overdue":
      return "Not returned on time";
  }
}
