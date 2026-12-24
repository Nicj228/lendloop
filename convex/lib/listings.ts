import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { enqueueLoanEvent } from "../automation/outbox";

/**
 * Hides a listing and declines its pending requests, so no borrower waits for an
 * answer that cannot come. Approved loans are left alone: the tool still has to
 * come back. Callers must have authorized the action.
 */
export async function removeListing(ctx: MutationCtx, toolId: Id<"tools">) {
  await ctx.db.patch("tools", toolId, { removed: true });
  const pending = await ctx.db
    .query("loans")
    .withIndex("by_tool_and_status", (q) => q.eq("toolId", toolId).eq("status", "pending"))
    .collect();
  for (const loan of pending) {
    await ctx.db.patch("loans", loan._id, { status: "declined" });
    await enqueueLoanEvent(ctx, loan, "loan.declined");
  }
}
