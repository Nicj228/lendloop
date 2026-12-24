/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import schema from "../convex/schema";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, sign } from "../convex/lib/signature";

const modules = import.meta.glob("../convex/**/*.ts");

/** Every test runs on this day unless it moves the clock. */
export const TODAY = "2026-06-10";

export const setNow = (iso: string) => vi.setSystemTime(new Date(iso));

/** Fresh backend with a fixed clock and an n8n that accepts everything. */
export function setup() {
  vi.useFakeTimers();
  setNow(`${TODAY}T12:00:00Z`);
  const n8n = vi.fn<typeof fetch>(async () => new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", n8n);
  return { t: convexTest(schema, modules), n8n };
}

export type Backend = ReturnType<typeof setup>["t"];

export async function signIn(t: Backend, givenName: string) {
  const email = `${givenName.toLowerCase()}@example.com`;
  const session = t.withIdentity({ subject: givenName, givenName, familyName: "Test", email });
  await session.mutation(api.users.ensure);
  return session;
}

export type Session = Awaited<ReturnType<typeof signIn>>;

export async function signInAdmin(t: Backend) {
  const admin = await signIn(t, "Admin");
  await t.mutation(internal.admin.setRole, { email: "admin@example.com", role: "admin" });
  return admin;
}

export const drill = {
  name: "Cordless drill",
  category: "power-tools",
  condition: "good",
  description: "18V, two batteries",
} as const;

export const listDrill = (session: Session) => session.mutation(api.tools.create, drill);

export function requestLoan(
  session: Session,
  toolId: Id<"tools">,
  startDate = "2026-06-10",
  endDate = "2026-06-12",
) {
  return session.mutation(api.loans.request, { toolId, startDate, endDate });
}

/** Lender Lena, borrower Ben, and a drill Ben has from June 10 to 12. */
export async function approvedLoan(t: Backend) {
  const lender = await signIn(t, "Lena");
  const borrower = await signIn(t, "Ben");
  const toolId = await listDrill(lender);
  const loanId = await requestLoan(borrower, toolId);
  await lender.mutation(api.loans.approve, { loanId });
  return { lender, borrower, toolId, loanId };
}

/** Runs every scheduled function, including delayed retries. */
export const runScheduled = (t: Backend) => t.finishAllScheduledFunctions(vi.runAllTimers);

export const events = (t: Backend) => t.run((ctx) => ctx.db.query("automationEvents").collect());

/** Calls a Convex HTTP endpoint the way n8n does. */
export async function n8nRequest(
  t: Backend,
  method: "GET" | "POST",
  path: string,
  data?: unknown,
  { secret = "test-secret-inbound", signedPath = path, ageSeconds = 0 } = {},
) {
  const body = data === undefined ? "" : JSON.stringify(data);
  const timestamp = Math.floor(Date.now() / 1000 - ageSeconds).toString();
  const signature = await sign(secret, { timestamp, scope: `${method} ${signedPath}`, body });
  return await t.fetch(path, {
    method,
    headers: { [TIMESTAMP_HEADER]: timestamp, [SIGNATURE_HEADER]: signature },
    ...(body && { body }),
  });
}
