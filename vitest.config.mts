import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
    env: {
      CLERK_JWT_ISSUER_DOMAIN: "https://clerk.test",
      N8N_WEBHOOK_URL: "https://n8n.test/webhook/loan-notifications",
      CONVEX_TO_N8N_SECRET: "test-secret-outbound",
      N8N_TO_CONVEX_SECRET: "test-secret-inbound",
    },
  },
});
