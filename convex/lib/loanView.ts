import type { Doc } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

const ACTIVITY_LIMIT = 5;

async function recentActivity(ctx: QueryCtx, loan: Doc<"loans">) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
    .order("desc")
    .take(ACTIVITY_LIMIT);
  // Error details stay on the admin page.
  return events.map(({ _id, type, status, updatedAt }) => ({ _id, type, status, updatedAt }));
}

/**
 * What one party (or an admin) sees of a loan. The other party's email appears
 * only while the loan is approved, because that is when they need to meet.
 */
export async function describeLoan(
  ctx: QueryCtx,
  loan: Doc<"loans">,
  viewer: "borrower" | "lender" | "admin",
) {
  const [tool, lender, borrower, activity] = await Promise.all([
    ctx.db.get("tools", loan.toolId),
    ctx.db.get("users", loan.lenderId),
    ctx.db.get("users", loan.borrowerId),
    recentActivity(ctx, loan),
  ]);
  const other = viewer === "borrower" ? lender : borrower;
  return {
    _id: loan._id,
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    returnedAt: loan.returnedAt ?? null,
    message: viewer === "admin" ? "" : loan.message,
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
