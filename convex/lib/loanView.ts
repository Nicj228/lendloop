import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import type { LoanParty } from "./access";

/** Lists show only the latest message. */
const ACTIVITY_LIMIT = 1;

async function recentActivity(ctx: QueryCtx, loan: Doc<"loans">, limit: number) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
    .order("desc")
    .take(limit);
  // Error details stay on the admin page.
  return events.map(({ _id, _creationTime, type, status, updatedAt, recipientId }) => ({
    _id,
    type,
    status,
    createdAt: _creationTime,
    updatedAt,
    recipient: recipientId === loan.lenderId ? ("lender" as const) : ("borrower" as const),
  }));
}

/**
 * What one party (or an admin) sees of a loan. The other party's email appears
 * only while the loan is approved, because that is when they need to meet.
 */
export async function describeLoan(
  ctx: QueryCtx,
  loan: Doc<"loans">,
  viewer: LoanParty | "admin",
  activityLimit = ACTIVITY_LIMIT,
) {
  const [tool, lender, borrower, activity] = await Promise.all([
    ctx.db.get("tools", loan.toolId),
    ctx.db.get("users", loan.lenderId),
    ctx.db.get("users", loan.borrowerId),
    recentActivity(ctx, loan, activityLimit),
  ]);
  const other = viewer === "borrower" ? lender : borrower;
  return {
    _id: loan._id,
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    message: viewer === "admin" ? "" : loan.message,
    requestedAt: loan._creationTime,
    tool: { name: tool?.name ?? "Removed tool", category: tool?.category ?? ("other" as const) },
    lender: {
      name: lender?.displayName || "A neighbor",
      trusted: lender?.trustedLender ?? false,
    },
    borrower: { name: borrower?.displayName || "A neighbor" },
    contactEmail:
      viewer !== "admin" && loan.status === "approved" ? (other?.email ?? null) : null,
    activity,
  };
}

export type LoanView = Awaited<ReturnType<typeof describeLoan>>;
