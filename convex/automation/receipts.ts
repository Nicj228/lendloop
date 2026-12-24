import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { internalMutation, internalQuery, type QueryCtx } from "../_generated/server";
import { daysBetween, isIsoDate, toIsoDate } from "../lib/dates";

/**
 * n8n -> Convex. These functions are internal: the only way in is the signed HTTP
 * layer in `automation/http.ts`. Every write can be repeated safely.
 */

const OVERDUE_LIMIT = 200;

const outcomeFields = {
  status: v.union(v.literal("sent"), v.literal("failed")),
  error: v.optional(v.string()),
};

export type WriteResult = "recorded" | "duplicate" | "rejected";

const reminderKey = (loanId: string, date: string) => `loan.overdue:${loanId}:${date}`;

const findEvent = (ctx: QueryCtx, dedupeKey: string) =>
  ctx.db
    .query("automationEvents")
    .withIndex("by_dedupe_key", (q) => q.eq("dedupeKey", dedupeKey))
    .unique();

/** `sent` is final, and repeating the current status changes nothing. */
const isSettled = (event: Doc<"automationEvents">, next: "sent" | "failed") =>
  event.status === "sent" || event.status === next;

export const recordReceipt = internalMutation({
  args: { deliveryId: v.string(), ...outcomeFields },
  handler: async (ctx, { deliveryId, status, error }): Promise<WriteResult> => {
    const [rawId, round] = deliveryId.split(".");
    const eventId = ctx.db.normalizeId("automationEvents", rawId);
    const event = eventId && (await ctx.db.get("automationEvents", eventId));
    if (!event) return "rejected";
    if (isSettled(event, status)) return "duplicate";
    // A late failure from an earlier round must not hide the retry in progress.
    if (status === "failed" && Number(round) !== event.round) return "duplicate";

    await ctx.db.patch("automationEvents", event._id, {
      status,
      error: status === "failed" ? (error ?? "n8n could not send the message") : undefined,
      updatedAt: Date.now(),
    });
    return "recorded";
  },
});

/** Loans past their return date that have not had a successful reminder on `today`. */
export const listOverdue = internalQuery({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const overdue = await ctx.db
      .query("loans")
      .withIndex("by_status_and_end", (q) => q.eq("status", "approved").lt("endDate", today))
      .take(OVERDUE_LIMIT);
    const reminders = await Promise.all(
      overdue.map(async (loan) => {
        const [event, borrower, tool] = await Promise.all([
          findEvent(ctx, reminderKey(loan._id, today)),
          ctx.db.get("users", loan.borrowerId),
          ctx.db.get("tools", loan.toolId),
        ]);
        if (event?.status === "sent" || !borrower || !tool) return [];
        return [
          {
            loanId: loan._id,
            reminderDate: today,
            recipient: { name: borrower.displayName, email: borrower.email },
            toolName: tool.name,
            dueDate: loan.endDate,
            daysOverdue: daysBetween(loan.endDate, today),
          },
        ];
      }),
    );
    return reminders.flat();
  },
});

/** At most one reminder per loan per day, however often n8n reports it. */
export const recordReminder = internalMutation({
  args: { loanId: v.string(), reminderDate: v.string(), ...outcomeFields },
  handler: async (ctx, { loanId, reminderDate, status, error }): Promise<WriteResult> => {
    const id = ctx.db.normalizeId("loans", loanId);
    const loan = id && (await ctx.db.get("loans", id));
    if (!loan) return "rejected";

    const now = Date.now();
    const dedupeKey = reminderKey(loan._id, reminderDate);
    const existing = await findEvent(ctx, dedupeKey);
    if (existing && isSettled(existing, status)) return "duplicate";

    const outcome = {
      status,
      error: status === "failed" ? (error ?? "n8n could not send the reminder") : undefined,
      updatedAt: now,
    };
    if (existing) {
      await ctx.db.patch("automationEvents", existing._id, {
        ...outcome,
        attempts: existing.attempts + 1,
      });
      return "recorded";
    }

    // The loan may have been returned since n8n fetched the list, which is fine:
    // the reminder did go out. It must have been a real loan, late on a real day.
    const wasLate =
      (loan.status === "approved" || loan.status === "returned") &&
      isIsoDate(reminderDate) &&
      loan.endDate < reminderDate &&
      reminderDate <= toIsoDate(now);
    if (!wasLate) return "rejected";

    await ctx.db.insert("automationEvents", {
      loanId: loan._id,
      recipientId: loan.borrowerId,
      type: "loan.overdue",
      dedupeKey,
      round: 1,
      attempts: 1,
      deadlineAt: now,
      ...outcome,
    });
    return "recorded";
  },
});

export const recordWorkflowError = internalMutation({
  args: {
    executionId: v.string(),
    workflow: v.string(),
    node: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args): Promise<WriteResult> => {
    const existing = await ctx.db
      .query("automationErrors")
      .withIndex("by_execution", (q) => q.eq("executionId", args.executionId))
      .unique();
    if (existing) return "duplicate";
    await ctx.db.insert("automationErrors", args);
    return "recorded";
  },
});
