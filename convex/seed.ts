import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { Category, Condition } from "./lib/catalog";
import { addDays, toIsoDate } from "./lib/dates";
import { appError } from "./lib/errors";

const NEIGHBORS = [
  { name: "Maya R.", trusted: true },
  { name: "Theo K.", trusted: false },
  { name: "Priya S.", trusted: false },
];

const TOOLS: [owner: number, string, Category, Condition, string][] = [
  [0, "Four-person tent", "camping", "good", "Poles, pegs and groundsheet included. Dry it before folding."],
  [0, "Hedge trimmer", "garden", "good", "Electric, 10 m cable. Cuts branches up to 15 mm."],
  [0, "Stand mixer", "kitchen", "new", "Dough hook and whisk included."],
  [1, "Hammer drill", "power-tools", "good", "Comes with a set of masonry bits."],
  [1, "Tile cutter", "hand-tools", "worn", "Manual, up to 60 cm tiles."],
  [1, "Orbital sander", "power-tools", "good", "Takes 125 mm discs. Bring your own sandpaper."],
  [2, "Carpet cleaner", "cleaning", "good", "Use the cleaning liquid in the box."],
  [2, "Pasta machine", "kitchen", "good", "Wipe it, never wash it."],
  [2, "Garden spade", "garden", "worn", "Sharp edge, solid handle."],
];

/**
 * Demo data: three neighbors, their tools, and one loan to you that is three days late.
 * The app refuses dates in the past, so this is the only way to see a reminder today.
 *   npx convex run seed:demo '{"email":"you@example.com"}'
 */
export const demo = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const you = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!you) throw appError("NOT_FOUND", "Sign in to the app once with this email first.");

    const seeded = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", "seed|0"))
      .unique();
    if (seeded) return "Demo data is already there.";

    const owners: Id<"users">[] = [];
    for (const [index, { name, trusted }] of NEIGHBORS.entries()) {
      owners.push(
        await ctx.db.insert("users", {
          tokenIdentifier: `seed|${index}`,
          email: `${name.split(" ")[0].toLowerCase()}@example.com`,
          displayName: name,
          role: "user",
          trustedLender: trusted,
        }),
      );
    }
    const toolIds: Id<"tools">[] = [];
    for (const [owner, name, category, condition, description] of TOOLS) {
      toolIds.push(
        await ctx.db.insert("tools", {
          ownerId: owners[owner],
          name,
          category,
          condition,
          description,
          removed: false,
        }),
      );
    }

    const today = toIsoDate(Date.now());
    await ctx.db.insert("loans", {
      toolId: toolIds[0],
      lenderId: owners[0],
      borrowerId: you._id,
      startDate: addDays(today, -7),
      endDate: addDays(today, -3),
      message: "For a weekend at the lake.",
      status: "approved",
    });
    return `Added ${TOOLS.length} tools and one overdue loan.`;
  },
});
