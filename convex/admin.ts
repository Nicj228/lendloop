import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { RECEIPT_TIMEOUT_MS } from "./automation/outbox";
import { requireActiveTool, requireAdmin } from "./lib/access";
import { appError } from "./lib/errors";
import { removeListing } from "./lib/listings";
import { describeLoan } from "./lib/loanView";
import { roleValidator } from "./schema";

const MEMBER_LIMIT = 200;
const PROBLEM_LIMIT = 50;

export const listLoans = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx);
    const result = await ctx.db.query("loans").order("desc").paginate(paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map((loan) => describeLoan(ctx, loan, "admin"))),
    };
  },
});

export const listMembers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").order("desc").take(MEMBER_LIMIT);
    return users.map(({ _id, displayName, role, trustedLender }) => ({
      _id,
      displayName: displayName || "No name yet",
      role,
      trustedLender,
    }));
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    if (!(await ctx.db.get("users", userId))) throw appError("NOT_FOUND", "Member not found.");
    await ctx.db.patch("users", userId, { trustedLender: trusted });
  },
});

export const removeTool = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    await requireAdmin(ctx);
    const tool = await requireActiveTool(ctx, toolId);
    await removeListing(ctx, tool._id);
  },
});

/** Messages that did not go out, and workflows that crashed. */
export const listAutomationProblems = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const [failed, errors] = await Promise.all([
      ctx.db
        .query("automationEvents")
        .withIndex("by_status_and_deadline", (q) => q.eq("status", "failed"))
        .order("desc")
        .take(PROBLEM_LIMIT),
      ctx.db.query("automationErrors").order("desc").take(PROBLEM_LIMIT),
    ]);
    return {
      failedEvents: await Promise.all(
        failed.map(async ({ _id, type, error, updatedAt, loanId }) => {
          const loan = await ctx.db.get("loans", loanId);
          const tool = loan && (await ctx.db.get("tools", loan.toolId));
          return {
            _id,
            type,
            error: error ?? "Unknown error",
            updatedAt,
            toolName: tool?.name ?? "Removed tool",
          };
        }),
      ),
      workflowErrors: errors.map(({ _id, _creationTime, workflow, node, message }) => ({
        _id,
        createdAt: _creationTime,
        workflow,
        node,
        message,
      })),
    };
  },
});

export const retryEvent = mutation({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, { eventId }) => {
    await requireAdmin(ctx);
    const event = await ctx.db.get("automationEvents", eventId);
    if (event?.status !== "failed") throw appError("CONFLICT", "Nothing to retry here.");
    if (event.type === "loan.overdue") {
      throw appError("CONFLICT", "The next daily run picks up overdue reminders by itself.");
    }
    const now = Date.now();
    const round = event.round + 1;
    await ctx.db.patch("automationEvents", eventId, {
      status: "queued",
      round,
      attempts: 0,
      deadlineAt: now + RECEIPT_TIMEOUT_MS,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(0, internal.automation.delivery.deliver, { eventId, round });
  },
});

/**
 * Internal on purpose: no client can call it, so nobody can promote themselves.
 *   npx convex run admin:setRole '{"email":"you@example.com","role":"admin"}'
 */
export const setRole = internalMutation({
  args: { email: v.string(), role: roleValidator },
  handler: async (ctx, { email, role }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!user) throw appError("NOT_FOUND", "No member with this email. Have they signed in once?");
    await ctx.db.patch("users", user._id, { role });
  },
});
