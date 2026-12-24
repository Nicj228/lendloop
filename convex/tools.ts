import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { requireOwnTool, requireUser } from "./lib/access";
import { availabilityOn, openLoansForTool } from "./lib/availability";
import { categoryValidator, conditionValidator, type Category } from "./lib/catalog";
import { appError } from "./lib/errors";
import { cleanText } from "./lib/text";
import { removeListing } from "./lib/listings";

const PUBLIC_LIMIT = 60;
const BROWSE_LIMIT = 200;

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

function activeTools(ctx: QueryCtx, category?: Category) {
  return ctx.db
    .query("tools")
    .withIndex("by_removed_and_category", (q) => {
      const active = q.eq("removed", false);
      return category ? active.eq("category", category) : active;
    })
    .order("desc");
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
  args: { today: v.string(), category: v.optional(categoryValidator) },
  handler: async (ctx, { today, category }) => {
    const user = await requireUser(ctx);
    const tools = await activeTools(ctx, category).take(BROWSE_LIMIT);
    return await Promise.all(
      tools.map(async (tool) => {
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
          // Dates only: who has the tool is between them and the lender.
          bookedPeriods: openLoans
            .map(({ startDate, endDate }) => ({ startDate, endDate }))
            .sort((a, b) => a.startDate.localeCompare(b.startDate)),
        };
      }),
    );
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
      tools.map(async ({ _id, name, category, condition, description }) => ({
        _id,
        name,
        category,
        condition,
        description,
        availability: availabilityOn(await openLoansForTool(ctx, _id), today),
      })),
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
