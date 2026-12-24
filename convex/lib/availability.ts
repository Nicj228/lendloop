import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type { IsoDate } from "./dates";

type Period = { startDate: IsoDate; endDate: IsoDate };

/** Approved loans that have not come back yet: what blocks a tool's calendar. */
export async function openLoansForTool(ctx: QueryCtx, toolId: Id<"tools">) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .take(100);
}

/** An overdue tool is still at the borrower's place, so it blocks up to today. */
const effectiveEnd = (loan: Period, today: IsoDate) =>
  loan.endDate < today ? today : loan.endDate;

export function findConflict<T extends Period>(
  openLoans: T[],
  wanted: Period,
  today: IsoDate,
): T | undefined {
  return openLoans.find(
    (loan) =>
      loan.startDate <= wanted.endDate && wanted.startDate <= effectiveEnd(loan, today),
  );
}

export type Availability =
  | { state: "available"; nextLoanStart: IsoDate | null }
  | { state: "on-loan"; dueDate: IsoDate };

export function availabilityOn(openLoans: Doc<"loans">[], today: IsoDate): Availability {
  const current = openLoans.find((loan) => loan.startDate <= today);
  if (current) return { state: "on-loan", dueDate: current.endDate };
  const starts = openLoans.map((loan) => loan.startDate).sort();
  return { state: "available", nextLoanStart: starts[0] ?? null };
}
