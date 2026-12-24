import { v } from "convex/values";
import { internal } from "../_generated/api";
import { env, internalAction, internalMutation, internalQuery } from "../_generated/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, WEBHOOK_SCOPE, sign } from "../lib/signature";
import { RECEIPT_TIMEOUT_MS } from "./outbox";

/** Convex -> n8n: hand queued events to the signed webhook, with retries. */

const MINUTE = 60 * 1000;
/** Wait before attempts 2, 3, 4 and 5. After that the event is marked failed. */
export const RETRY_DELAYS_MS = [0.5 * MINUTE, 2 * MINUTE, 10 * MINUTE, 60 * MINUTE];
const REQUEST_TIMEOUT_MS = 10_000;
/** n8n rejected the request itself (bad signature or payload); resending cannot help. */
const PERMANENT_STATUSES = new Set([400, 401, 403]);

const eventRef = { eventId: v.id("automationEvents"), round: v.number() };

/** Only the fields the message template needs: no ids of people, no request text. */
export const getPayload = internalQuery({
  args: eventRef,
  handler: async (ctx, { eventId, round }) => {
    const event = await ctx.db.get("automationEvents", eventId);
    if (!event || event.status !== "queued" || event.round !== round) return null;
    const loan = await ctx.db.get("loans", event.loanId);
    const [recipient, tool] = await Promise.all([
      ctx.db.get("users", event.recipientId),
      loan && ctx.db.get("tools", loan.toolId),
    ]);
    if (!loan || !recipient || !tool) return null;
    return {
      deliveryId: `${eventId}.${round}`,
      type: event.type,
      recipient: { name: recipient.displayName, email: recipient.email },
      loan: { toolName: tool.name, startDate: loan.startDate, endDate: loan.endDate },
    };
  },
});

export const deliver = internalAction({
  args: eventRef,
  handler: async (ctx, ref) => {
    const payload = await ctx.runQuery(internal.automation.delivery.getPayload, ref);
    // Already handled, or replaced by a newer round.
    if (!payload) return;

    const body = JSON.stringify(payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    let failure: { error: string; permanent: boolean } | undefined;
    try {
      const signature = await sign(env.CONVEX_TO_N8N_SECRET, {
        timestamp,
        scope: WEBHOOK_SCOPE,
        body,
      });
      const response = await fetch(env.N8N_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          [TIMESTAMP_HEADER]: timestamp,
          [SIGNATURE_HEADER]: signature,
        },
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        failure = {
          error: `n8n answered HTTP ${response.status}`,
          permanent: PERMANENT_STATUSES.has(response.status),
        };
      }
    } catch (error) {
      failure = {
        error: `n8n unreachable: ${error instanceof Error ? error.message : "unknown error"}`,
        permanent: false,
      };
    }
    await ctx.runMutation(internal.automation.delivery.recordAttempt, { ...ref, failure });
  },
});

export const recordAttempt = internalMutation({
  args: {
    ...eventRef,
    failure: v.optional(v.object({ error: v.string(), permanent: v.boolean() })),
  },
  handler: async (ctx, { eventId, round, failure }) => {
    const event = await ctx.db.get("automationEvents", eventId);
    // The receipt can arrive before this mutation; never move an event backwards.
    if (!event || event.status !== "queued" || event.round !== round) return;

    const now = Date.now();
    const attempts = event.attempts + 1;
    if (!failure) {
      await ctx.db.patch("automationEvents", eventId, {
        status: "accepted",
        attempts,
        error: undefined,
        deadlineAt: now + RECEIPT_TIMEOUT_MS,
        updatedAt: now,
      });
      return;
    }

    const error = failure.error.slice(0, 300);
    const delay = failure.permanent ? undefined : RETRY_DELAYS_MS[attempts - 1];
    if (delay === undefined) {
      console.error(`Automation event ${eventId} failed: ${error}`);
      await ctx.db.patch("automationEvents", eventId, {
        status: "failed",
        attempts,
        error,
        updatedAt: now,
      });
      return;
    }
    await ctx.db.patch("automationEvents", eventId, {
      attempts,
      error,
      deadlineAt: now + delay + RECEIPT_TIMEOUT_MS,
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(delay, internal.automation.delivery.deliver, { eventId, round });
  },
});

/**
 * Safety net, run by cron. Catches what no error handler can: n8n accepted an event
 * and then died, or a delivery action was lost. We flag instead of resending because
 * the message may have gone out; an admin decides.
 */
export const failOverdueEvents = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    for (const status of ["queued", "accepted"] as const) {
      const lost = await ctx.db
        .query("automationEvents")
        .withIndex("by_status_and_deadline", (q) => q.eq("status", status).lt("deadlineAt", now))
        .take(100);
      for (const event of lost) {
        console.error(`Automation event ${event._id} got no receipt from n8n`);
        await ctx.db.patch("automationEvents", event._id, {
          status: "failed",
          error: event.error ?? "No receipt from n8n before the deadline",
          updatedAt: now,
        });
      }
    }
  },
});
