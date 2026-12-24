import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { findCurrentUser, requireUser } from "./lib/access";
import { appError } from "./lib/errors";
import { cleanText } from "./lib/text";

/** The signed-in user's own profile, or null before `ensure` has run. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await findCurrentUser(ctx);
    if (!user) return null;
    const { _id, displayName, role, trustedLender } = user;
    return { _id, displayName, role, trustedLender };
  },
});

/** Creates or refreshes the caller's row from their verified Clerk token. */
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw appError("UNAUTHENTICATED", "Sign in to continue.");
    if (!identity.email) {
      throw appError("INVALID", "Your account needs an email address to use LendLoop.");
    }

    const existing = await findCurrentUser(ctx);
    if (existing) {
      if (existing.email !== identity.email) {
        await ctx.db.patch("users", existing._id, { email: identity.email });
      }
      return;
    }

    // Neighbors see "Maya R.", not the full legal name.
    const initial = identity.familyName ? ` ${identity.familyName[0]}.` : "";
    await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      email: identity.email,
      displayName: identity.givenName ? `${identity.givenName}${initial}`.slice(0, 40) : "",
      role: "user",
      trustedLender: false,
    });
  },
});

export const setDisplayName = mutation({
  args: { displayName: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.patch("users", user._id, {
      displayName: cleanText("Name", args.displayName, { min: 2, max: 40 }),
    });
  },
});
