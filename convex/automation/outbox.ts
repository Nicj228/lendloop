import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

type LoanEventType = Exclude<Doc<"automationEvents">["type"], "loan.overdue">;

/** How long n8n has to confirm a message, or a retry has to run, before we call it lost. */
export const RECEIPT_TIMEOUT_MS = 15 * 60 * 1000;

const defaultRecipient = (loan: Doc<"loans">, type: LoanEventType) =>
  type === "loan.requested" ? loan.lenderId : loan.borrowerId;

/**
 * Transactional outbox. The event row and the scheduled delivery commit together
 * with the loan change, so a status change can never lose its notification, and a
 * rolled-back change can never send one.
 */
export async function enqueueLoanEvent(
  ctx: MutationCtx,
  loan: Doc<"loans">,
  type: LoanEventType,
  recipientId: Id<"users"> = defaultRecipient(loan, type),
) {
  const now = Date.now();
  // A loan enters each status at most once, so this key is unique by design.
  const eventId = await ctx.db.insert("automationEvents", {
    loanId: loan._id,
    recipientId,
    type,
    dedupeKey: `${type}:${loan._id}`,
    status: "queued",
    round: 1,
    attempts: 0,
    deadlineAt: now + RECEIPT_TIMEOUT_MS,
    updatedAt: now,
  });
  await ctx.scheduler.runAfter(0, internal.automation.delivery.deliver, { eventId, round: 1 });
}
