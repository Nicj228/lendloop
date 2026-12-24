import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { enqueueLoanEvent } from "./automation/outbox";
import {
  requireActiveTool,
  requireLoanParty,
  requireLoanViewer,
  requireUser,
} from "./lib/access";
import { findConflict, openLoansForTool } from "./lib/availability";
import { toIsoDate } from "./lib/dates";
import { appError } from "./lib/errors";
import { describeLoan } from "./lib/loanView";
import { periodProblem } from "./lib/period";
import { cleanText } from "./lib/text";

const LIST_LIMIT = 100;
const HISTORY_LIMIT = 50;
/** Each request notifies someone, so one account cannot flood the neighborhood. */
const MAX_PENDING_REQUESTS = 20;

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .take(LIST_LIMIT);
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan, "borrower")));
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .order("desc")
      .take(LIST_LIMIT);
    return await Promise.all(loans.map((loan) => describeLoan(ctx, loan, "lender")));
  },
});

/** One loan with its full history. */
export const get = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan, viewer } = await requireLoanViewer(ctx, loanId);
    return { viewer, loan: await describeLoan(ctx, loan, viewer, HISTORY_LIMIT) };
  },
});

/** What is waiting for the caller, for the counters in the navigation. */
export const attention = query({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const user = await requireUser(ctx);
    const [incoming, borrowed] = await Promise.all([
      ctx.db
        .query("loans")
        .withIndex("by_lender_and_status", (q) => q.eq("lenderId", user._id).eq("status", "pending"))
        .take(LIST_LIMIT),
      ctx.db
        .query("loans")
        .withIndex("by_borrower_and_status", (q) =>
          q.eq("borrowerId", user._id).eq("status", "approved"),
        )
        .take(LIST_LIMIT),
    ]);
    return {
      incoming: incoming.length,
      overdue: borrowed.filter((loan) => loan.endDate < today).length,
    };
  },
});

export const request = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.optional(v.string()),
  },
  handler: async (ctx, { toolId, startDate, endDate, message }) => {
    const user = await requireUser(ctx);
    const tool = await requireActiveTool(ctx, toolId);
    if (tool.ownerId === user._id) {
      throw appError("INVALID", "This is your own tool.");
    }

    const today = toIsoDate(Date.now());
    const problem = periodProblem(startDate, endDate, today);
    if (problem) throw appError("INVALID", problem);

    if (findConflict(await openLoansForTool(ctx, toolId), { startDate, endDate }, today)) {
      throw appError("CONFLICT", "The tool is already booked for some of those days.");
    }

    const pending = await ctx.db
      .query("loans")
      .withIndex("by_borrower_and_status", (q) =>
        q.eq("borrowerId", user._id).eq("status", "pending"),
      )
      .take(MAX_PENDING_REQUESTS);
    if (pending.some((loan) => loan.toolId === toolId)) {
      throw appError("CONFLICT", "You already have a pending request for this tool.");
    }
    if (pending.length === MAX_PENDING_REQUESTS) {
      throw appError("CONFLICT", "You have too many pending requests. Cancel one first.");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      lenderId: tool.ownerId,
      borrowerId: user._id,
      startDate,
      endDate,
      message: cleanText("Message", message ?? "", { min: 0, max: 300 }),
      status: "pending",
    });
    const loan = (await ctx.db.get("loans", loanId))!;
    await enqueueLoanEvent(ctx, loan, "loan.requested");
    return loanId;
  },
});

function requireStatus(loan: Doc<"loans">, status: Doc<"loans">["status"]) {
  if (loan.status !== status) {
    throw appError("CONFLICT", `This loan is already ${loan.status}.`);
  }
}

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan } = await requireLoanParty(ctx, loanId, ["lender"]);
    requireStatus(loan, "pending");

    const today = toIsoDate(Date.now());
    if (loan.endDate < today) {
      throw appError("CONFLICT", "The requested dates have passed. Decline this request.");
    }
    // Checked again here: another request may have been accepted since this one was made.
    if (findConflict(await openLoansForTool(ctx, loan.toolId), loan, today)) {
      throw appError("CONFLICT", "The tool is already lent out for some of those days.");
    }

    await ctx.db.patch("loans", loanId, { status: "approved" });
    await enqueueLoanEvent(ctx, loan, "loan.approved");
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan } = await requireLoanParty(ctx, loanId, ["lender"]);
    requireStatus(loan, "pending");
    await ctx.db.patch("loans", loanId, { status: "declined" });
    await enqueueLoanEvent(ctx, loan, "loan.declined");
  },
});

/** The borrower can withdraw a request; either side can call off a loan before it starts. */
export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan, party } = await requireLoanParty(ctx, loanId, ["borrower", "lender"]);
    if (loan.status === "approved") {
      if (loan.startDate <= toIsoDate(Date.now())) {
        throw appError("CONFLICT", "This loan has started. Mark it returned instead.");
      }
    } else {
      requireStatus(loan, "pending");
      if (party === "lender") throw appError("FORBIDDEN", "Decline the request instead.");
    }
    await ctx.db.patch("loans", loanId, { status: "cancelled" });
    await enqueueLoanEvent(
      ctx,
      loan,
      "loan.cancelled",
      party === "borrower" ? loan.lenderId : loan.borrowerId,
    );
  },
});

/** Lender only: a borrower who could close a loan could also silence its reminders. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const { loan } = await requireLoanParty(ctx, loanId, ["lender"]);
    requireStatus(loan, "approved");
    if (loan.startDate > toIsoDate(Date.now())) {
      throw appError("CONFLICT", "This loan has not started yet. Cancel it instead.");
    }
    await ctx.db.patch("loans", loanId, { status: "returned", returnedAt: Date.now() });
    await enqueueLoanEvent(ctx, loan, "loan.returned");
  },
});
