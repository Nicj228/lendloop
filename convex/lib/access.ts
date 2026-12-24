import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { appError } from "./errors";

/**
 * Every authorization decision lives here. Public functions call exactly one of
 * these helpers before touching data; none of them trusts a client-supplied user id.
 */

export async function findCurrentUser(ctx: QueryCtx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
}

export async function requireUser(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await findCurrentUser(ctx);
  if (!user) throw appError("UNAUTHENTICATED", "Sign in to continue.");
  return user;
}

export async function requireAdmin(ctx: QueryCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") throw appError("FORBIDDEN", "Only admins can do this.");
  return user;
}

export async function requireActiveTool(ctx: QueryCtx, toolId: Id<"tools">) {
  const tool = await ctx.db.get("tools", toolId);
  if (!tool || tool.removed) throw appError("NOT_FOUND", "This tool is no longer listed.");
  return tool;
}

/** The caller must own the tool. Admins get no exception: they remove, they don't edit. */
export async function requireOwnTool(ctx: QueryCtx, toolId: Id<"tools">) {
  const user = await requireUser(ctx);
  const tool = await requireActiveTool(ctx, toolId);
  if (tool.ownerId !== user._id) {
    throw appError("FORBIDDEN", "You can only change your own listings.");
  }
  return { user, tool };
}

export type LoanParty = "lender" | "borrower";

function partyOf(loan: Doc<"loans"> | null, user: Doc<"users">): LoanParty | null {
  if (loan?.lenderId === user._id) return "lender";
  if (loan?.borrowerId === user._id) return "borrower";
  return null;
}

/** The caller must be one of the `allowed` parties of this loan. */
export async function requireLoanParty(
  ctx: QueryCtx | MutationCtx,
  loanId: Id<"loans">,
  allowed: readonly LoanParty[],
) {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get("loans", loanId);
  const party = partyOf(loan, user);

  // Outsiders get the same answer whether or not the loan exists.
  if (!loan || !party) throw appError("NOT_FOUND", "Loan not found.");
  if (!allowed.includes(party)) {
    throw appError("FORBIDDEN", `Only the ${allowed.join(" or ")} can do this.`);
  }
  return { user, loan, party };
}

/** Reading a loan: its two parties, or an admin (who gets a reduced view). */
export async function requireLoanViewer(
  ctx: QueryCtx,
  loanId: Id<"loans">,
): Promise<{ loan: Doc<"loans">; viewer: LoanParty | "admin" }> {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get("loans", loanId);
  const viewer = partyOf(loan, user) ?? (user.role === "admin" ? "admin" : null);
  if (!loan || !viewer) throw appError("NOT_FOUND", "Loan not found.");
  return { loan, viewer };
}
