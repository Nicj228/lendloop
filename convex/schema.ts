import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { categoryValidator, conditionValidator } from "./lib/catalog";

export const roleValidator = v.union(v.literal("user"), v.literal("admin"));

export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

export const eventTypeValidator = v.union(
  v.literal("loan.requested"),
  v.literal("loan.approved"),
  v.literal("loan.declined"),
  v.literal("loan.cancelled"),
  v.literal("loan.returned"),
  v.literal("loan.overdue"),
);

/**
 * queued   -> waiting to be handed to n8n (including between retries)
 * accepted -> n8n verified and took it; waiting for the signed receipt
 * sent     -> the message went out (final)
 * failed   -> gave up; visible to admins, who can retry
 */
export const eventStatusValidator = v.union(
  v.literal("queued"),
  v.literal("accepted"),
  v.literal("sent"),
  v.literal("failed"),
);

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    email: v.string(),
    /** What neighbors see. Empty until the user picks one. */
    displayName: v.string(),
    role: roleValidator,
    trustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    /** Soft delete: past loans keep pointing at a real tool. */
    removed: v.boolean(),
  })
    .index("by_removed", ["removed"])
    .index("by_owner_and_removed", ["ownerId", "removed"]),

  loans: defineTable({
    toolId: v.id("tools"),
    /** Copied from the tool so access checks and lists need no join. */
    lenderId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    message: v.string(),
    status: loanStatusValidator,
    returnedAt: v.optional(v.number()),
  })
    .index("by_tool_and_status", ["toolId", "status"])
    .index("by_lender", ["lenderId"])
    .index("by_lender_and_status", ["lenderId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_borrower_and_status", ["borrowerId", "status"])
    .index("by_status_and_end", ["status", "endDate"]),

  /** Outbox for n8n and, at the same time, the activity log shown on each loan. */
  automationEvents: defineTable({
    loanId: v.id("loans"),
    recipientId: v.id("users"),
    type: eventTypeValidator,
    /** Makes every write idempotent: one row per message that should ever exist. */
    dedupeKey: v.string(),
    status: eventStatusValidator,
    /** Bumped by a manual retry, so n8n can tell it from an automatic resend. */
    round: v.number(),
    /** Delivery attempts in the current round. */
    attempts: v.number(),
    /** Past this time a queued or accepted event is considered lost. */
    deadlineAt: v.number(),
    updatedAt: v.number(),
    error: v.optional(v.string()),
  })
    .index("by_dedupe_key", ["dedupeKey"])
    .index("by_loan", ["loanId"])
    .index("by_status_and_deadline", ["status", "deadlineAt"]),

  /** Unexpected n8n crashes, reported by the error workflow. */
  automationErrors: defineTable({
    executionId: v.string(),
    workflow: v.string(),
    node: v.string(),
    message: v.string(),
  }).index("by_execution", ["executionId"]),
});
