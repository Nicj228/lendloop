import type { PublicHttpAction } from "convex/server";
import { z } from "zod";
import { internal } from "../_generated/api";
import { env, httpAction, type ActionCtx } from "../_generated/server";
import { toIsoDate } from "../lib/dates";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "../lib/signature";
import type { WriteResult } from "./receipts";

const MAX_BODY_CHARS = 10_000;

const text = (max: number) => z.string().min(1).max(max);
/** Error text from n8n is truncated, not refused: losing the report would be worse. */
const errorText = z.string().transform((value) => value.slice(0, 300));
const outcome = { status: z.enum(["sent", "failed"]), error: errorText.optional() };

const receiptSchema = z.object({ deliveryId: text(100), ...outcome });
const reminderSchema = z.object({ loanId: text(64), reminderDate: text(10), ...outcome });
const workflowErrorSchema = z.object({
  executionId: text(64),
  workflow: text(200),
  node: text(200),
  message: errorText,
});

const json = (status: number, data: unknown) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** Runs `handler` only when the request carries a fresh, valid n8n signature. */
function signedAction(handler: (ctx: ActionCtx, body: string) => Promise<Response>): PublicHttpAction {
  return httpAction(async (ctx, request) => {
    const body = await request.text();
    if (body.length > MAX_BODY_CHARS) return json(413, { error: "Body too large" });

    const result = await verify(
      env.N8N_TO_CONVEX_SECRET,
      {
        timestamp: request.headers.get(TIMESTAMP_HEADER),
        signature: request.headers.get(SIGNATURE_HEADER),
        scope: `${request.method} ${new URL(request.url).pathname}`,
        body,
      },
      Date.now(),
    );
    if (!result.ok) {
      // The reason helps us debug; the caller only learns that it was refused.
      console.warn(`Refused n8n request: signature ${result.reason}`);
      return json(401, { error: "Invalid signature" });
    }
    return await handler(ctx, body);
  });
}

function signedWrite<T>(
  schema: z.ZodType<T>,
  write: (ctx: ActionCtx, data: T) => Promise<WriteResult>,
): PublicHttpAction {
  return signedAction(async (ctx, body) => {
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      return json(400, { error: "Body is not JSON" });
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success) return json(400, { error: "Unexpected body" });

    const result = await write(ctx, parsed.data);
    // A duplicate is a success: it tells a retrying client to stop.
    return json(result === "rejected" ? 422 : 200, { result });
  });
}

export const overdueLoans: PublicHttpAction = signedAction(async (ctx): Promise<Response> => {
  const today = toIsoDate(Date.now());
  return json(200, {
    reminders: await ctx.runQuery(internal.automation.receipts.listOverdue, { today }),
  });
});

export const receipts: PublicHttpAction = signedWrite(receiptSchema, (ctx, data): Promise<WriteResult> =>
  ctx.runMutation(internal.automation.receipts.recordReceipt, data),
);

export const reminders: PublicHttpAction = signedWrite(reminderSchema, (ctx, data): Promise<WriteResult> =>
  ctx.runMutation(internal.automation.receipts.recordReminder, data),
);

export const workflowErrors: PublicHttpAction = signedWrite(workflowErrorSchema, (ctx, data): Promise<WriteResult> =>
  ctx.runMutation(internal.automation.receipts.recordWorkflowError, data),
);
