import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { requireOwnTool, requireUser } from "./lib/access";
import { availabilityOn, openLoansForTool } from "./lib/availability";
import { categoryValidator, conditionValidator } from "./lib/catalog";
import { appError } from "./lib/errors";
import { cleanText } from "./lib/text";
import { removeListing } from "./lib/listings";

const PUBLIC_LIMIT = 60;
const BROWSE_LIMIT = 200;
const PENDING_LIMIT = 50;

const listingFields = {
  name: v.string(),
  category: categoryValidator,
  condition: conditionValidator,
  description: v.string(),
};

function validateListing(args: Pick<Doc<"tools">, keyof typeof listingFields>) {
  return {
    name: cleanText("Name", args.name, { min: 2, max: 60 }),
    category: args.category,
    condition: args.condition,
    description: cleanText("Description", args.description, { min: 0, max: 400 }),
  };
}

const activeTools = (ctx: QueryCtx) =>
  ctx.db
    .query("tools")
    .withIndex("by_removed", (q) => q.eq("removed", false))
    .order("desc");

/** The caller's pending and approved loans by tool, to show "Requested" on the board. */
async function myOpenLoans(ctx: QueryCtx, user: Doc<"users">) {
  const byStatus = (status: "pending" | "approved") =>
    ctx.db
      .query("loans")
      .withIndex("by_borrower_and_status", (q) => q.eq("borrowerId", user._id).eq("status", status))
      .take(100);
  const [approved, pending] = await Promise.all([byStatus("approved"), byStatus("pending")]);
  // A pending request wins over an approved loan of the same tool: it is the newer news.
  return new Map([...approved, ...pending].map((loan) => [loan.toolId, loan]));
}

/** What a signed-in neighbor sees of a tool. */
async function describeTool(
  ctx: QueryCtx,
  tool: Doc<"tools">,
  user: Doc<"users">,
  myLoan: Doc<"loans"> | undefined,
  today: string,
) {
  const [owner, openLoans] = await Promise.all([
    ctx.db.get("users", tool.ownerId),
    openLoansForTool(ctx, tool._id),
  ]);
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
    lender: {
      name: owner?.displayName || "A neighbor",
      trusted: owner?.trustedLender ?? false,
    },
    isMine: tool.ownerId === user._id,
    availability: availabilityOn(openLoans, today),
    myLoan: myLoan
      ? {
          _id: myLoan._id,
          status: myLoan.status,
          startDate: myLoan.startDate,
          endDate: myLoan.endDate,
        }
      : null,
    // Dates only: who has the tool is between them and the lender.
    bookedPeriods: openLoans
      .map(({ startDate, endDate }) => ({ startDate, endDate }))
      .sort((a, b) => a.startDate.localeCompare(b.startDate)),
  };
}

/*
 * Read queries take `today` from the client: a query that read the clock itself
 * would be cached and go stale at midnight. It only affects what is displayed.
 * Every write checks dates against the server clock.
 */

/** The only unauthenticated query. Returns name and category, nothing else, not even ids. */
export const listPublic = query({
  args: { today: v.string() },
  returns: v.array(v.object({ name: v.string(), category: categoryValidator })),
  handler: async (ctx, { today }) => {
    const tools = await activeTools(ctx).take(PUBLIC_LIMIT);
    const available = await Promise.all(
      tools.map(async (tool) => {
        const { state } = availabilityOn(await openLoansForTool(ctx, tool._id), today);
        return state === "available" ? [{ name: tool.name, category: tool.category }] : [];
      }),
    );
    return available.flat();
  },
});

export const browse = query({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const user = await requireUser(ctx);
    const [tools, myLoans] = await Promise.all([
      activeTools(ctx).take(BROWSE_LIMIT),
      myOpenLoans(ctx, user),
    ]);
    return await Promise.all(
      tools.map((tool) => describeTool(ctx, tool, user, myLoans.get(tool._id), today)),
    );
  },
});

/** Null once the listing is gone, which can happen while someone is looking at it. */
export const get = query({
  args: { toolId: v.id("tools"), today: v.string() },
  handler: async (ctx, { toolId, today }) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get("tools", toolId);
    if (!tool || tool.removed) return null;
    const myLoans = await myOpenLoans(ctx, user);
    return await describeTool(ctx, tool, user, myLoans.get(toolId), today);
  },
});

export const listMine = query({
  args: { today: v.string() },
  handler: async (ctx, { today }) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner_and_removed", (q) => q.eq("ownerId", user._id).eq("removed", false))
      .order("desc")
      .take(BROWSE_LIMIT);
    return await Promise.all(
      tools.map(async ({ _id, name, category, condition, description }) => {
        const [openLoans, pending] = await Promise.all([
          openLoansForTool(ctx, _id),
          ctx.db
            .query("loans")
            .withIndex("by_tool_and_status", (q) => q.eq("toolId", _id).eq("status", "pending"))
            .take(PENDING_LIMIT),
        ]);
        return {
          _id,
          name,
          category,
          condition,
          description,
          availability: availabilityOn(openLoans, today),
          pendingRequests: pending.length,
        };
      }),
    );
  },
});

export const create = mutation({
  args: listingFields,
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    return await ctx.db.insert("tools", {
      ...validateListing(args),
      ownerId: user._id,
      removed: false,
    });
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...listingFields },
  handler: async (ctx, { toolId, ...fields }) => {
    const { tool } = await requireOwnTool(ctx, toolId);
    await ctx.db.patch("tools", tool._id, validateListing(fields));
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const { tool } = await requireOwnTool(ctx, toolId);
    const openLoans = await openLoansForTool(ctx, tool._id);
    if (openLoans.length > 0) {
      throw appError(
        "CONFLICT",
        "This tool is lent out or booked. Finish or cancel those loans first.",
      );
    }
    await removeListing(ctx, tool._id);
  },
});
