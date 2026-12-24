import { defineApp } from "convex/server";
import { v } from "convex/values";

// Declared variables are validated at deploy time, so a missing secret fails the
// deploy instead of failing the first request that needs it.
const app = defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    N8N_WEBHOOK_URL: v.string(),
    // One secret per direction: a leak on one side cannot be used to forge the other.
    CONVEX_TO_N8N_SECRET: v.string(),
    N8N_TO_CONVEX_SECRET: v.string(),
  },
});

export default app;
