import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, WEBHOOK_SCOPE, verify } from "../convex/lib/signature";
import {
  approvedLoan,
  events,
  listDrill,
  n8nRequest,
  requestLoan,
  runScheduled,
  setNow,
  setup,
  signIn,
  signInAdmin,
} from "./helpers";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function pendingRequest(t: ReturnType<typeof setup>["t"]) {
  const lender = await signIn(t, "Lena");
  const borrower = await signIn(t, "Ben");
  const loanId = await requestLoan(borrower, await listDrill(lender));
  return { lender, borrower, loanId };
}

describe("Convex -> n8n notifications", () => {
  it("sends a signed, minimal payload to the right person", async () => {
    const { t, n8n } = setup();
    await pendingRequest(t);
    await runScheduled(t);

    expect(n8n).toHaveBeenCalledTimes(1);
    const init = n8n.mock.calls[0][1]!;
    const body = init.body as string;
    const [event] = await events(t);
    expect(JSON.parse(body)).toEqual({
      deliveryId: `${event._id}.1`,
      type: "loan.requested",
      recipient: { name: "Lena T.", email: "lena@example.com" },
      loan: { toolName: "Cordless drill", startDate: "2026-06-10", endDate: "2026-06-12" },
    });

    const headers = new Headers(init.headers);
    const request = {
      timestamp: headers.get(TIMESTAMP_HEADER),
      signature: headers.get(SIGNATURE_HEADER),
      scope: WEBHOOK_SCOPE,
      body,
    };
    expect(await verify("test-secret-outbound", request, Date.now())).toEqual({ ok: true });
    expect(event.status).toBe("accepted");
  });

  it("notifies the borrower of decisions", async () => {
    const { t } = setup();
    const { borrower } = await approvedLoan(t);
    await runScheduled(t);
    const ben = (await borrower.query(api.users.me))!;
    const approved = (await events(t)).find((event) => event.type === "loan.approved");
    expect(approved).toMatchObject({ recipientId: ben._id, status: "accepted" });
  });

  it("retries while n8n is down, then succeeds", async () => {
    const { t, n8n } = setup();
    n8n.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    n8n.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await pendingRequest(t);
    await runScheduled(t);
    expect(n8n).toHaveBeenCalledTimes(3);
    expect(await events(t)).toMatchObject([{ status: "accepted", attempts: 3 }]);
  });

  it("gives up visibly after five attempts, and an admin can retry", async () => {
    const { t, n8n } = setup();
    n8n.mockImplementation(async () => new Response(null, { status: 500 }));
    await pendingRequest(t);
    await runScheduled(t);
    expect(n8n).toHaveBeenCalledTimes(5);

    const admin = await signInAdmin(t);
    const { failedEvents } = await admin.query(api.admin.listAutomationProblems);
    expect(failedEvents).toMatchObject([{ error: "n8n answered HTTP 500" }]);

    n8n.mockImplementation(async () => new Response(null, { status: 202 }));
    await admin.mutation(api.admin.retryEvent, { eventId: failedEvents[0]._id });
    await runScheduled(t);
    expect(await events(t)).toMatchObject([{ status: "accepted", round: 2 }]);
  });

  it("does not retry a refused signature", async () => {
    const { t, n8n } = setup();
    n8n.mockImplementation(async () => new Response(null, { status: 401 }));
    await pendingRequest(t);
    await runScheduled(t);
    expect(n8n).toHaveBeenCalledTimes(1);
    expect(await events(t)).toMatchObject([{ status: "failed" }]);
  });

  it("flags events n8n accepted but never confirmed", async () => {
    const { t } = setup();
    await pendingRequest(t);
    await runScheduled(t);
    await t.mutation(internal.automation.delivery.failOverdueEvents);
    expect(await events(t)).toMatchObject([{ status: "accepted" }]);

    setNow("2026-06-10T13:00:00Z");
    await t.mutation(internal.automation.delivery.failOverdueEvents);
    expect(await events(t)).toMatchObject([
      { status: "failed", error: "No receipt from n8n before the deadline" },
    ]);
  });
});

describe("n8n -> Convex authentication", () => {
  const endpoints = [
    ["GET", "/n8n/overdue-loans"],
    ["POST", "/n8n/receipts"],
    ["POST", "/n8n/reminders"],
    ["POST", "/n8n/errors"],
  ] as const;

  it.each(endpoints)("%s %s refuses unsigned and badly signed requests", async (method, path) => {
    const { t } = setup();
    const data = method === "POST" ? {} : undefined;
    expect((await t.fetch(path, { method })).status).toBe(401);
    const attempts = [
      { secret: "wrong" },
      { secret: "test-secret-outbound" }, // the other direction's secret
      { signedPath: "/n8n/other" }, // signature made for another endpoint
      { ageSeconds: 600 }, // replayed later
    ];
    for (const options of attempts) {
      expect((await n8nRequest(t, method, path, data, options)).status).toBe(401);
    }
  });

  it("refuses a signed body with the wrong shape", async () => {
    const { t } = setup();
    expect((await n8nRequest(t, "POST", "/n8n/receipts", { status: "sent" })).status).toBe(400);
  });
});

describe("notification receipts", () => {
  it("are idempotent, and 'sent' is final", async () => {
    const { t } = setup();
    await pendingRequest(t);
    await runScheduled(t);
    const deliveryId = `${(await events(t))[0]._id}.1`;
    const post = async (status: string) =>
      (await n8nRequest(t, "POST", "/n8n/receipts", { deliveryId, status })).json();

    expect(await post("sent")).toEqual({ result: "recorded" });
    const [afterFirst] = await events(t);
    setNow("2026-06-10T12:02:00Z");
    expect(await post("sent")).toEqual({ result: "duplicate" });
    expect(await post("failed")).toEqual({ result: "duplicate" });
    expect(await events(t)).toEqual([afterFirst]);
  });

  it("are refused for unknown deliveries", async () => {
    const { t } = setup();
    const response = await n8nRequest(t, "POST", "/n8n/receipts", {
      deliveryId: "nope.1",
      status: "sent",
    });
    expect(response.status).toBe(422);
  });
});

describe("overdue reminders", () => {
  const fetchReminders = async (t: ReturnType<typeof setup>["t"]) =>
    (await (await n8nRequest(t, "GET", "/n8n/overdue-loans")).json()).reminders;

  it("start the day after the return date and stop once returned", async () => {
    const { t } = setup();
    const { lender, loanId } = await approvedLoan(t); // due June 12

    setNow("2026-06-12T23:59:00Z");
    expect(await fetchReminders(t)).toEqual([]);

    setNow("2026-06-15T09:00:00Z");
    expect(await fetchReminders(t)).toEqual([
      {
        loanId,
        reminderDate: "2026-06-15",
        recipient: { name: "Ben T.", email: "ben@example.com" },
        toolName: "Cordless drill",
        dueDate: "2026-06-12",
        daysOverdue: 3,
      },
    ]);

    await lender.mutation(api.loans.markReturned, { loanId });
    expect(await fetchReminders(t)).toEqual([]);
  });

  it("ignore pending requests whose dates have passed", async () => {
    const { t } = setup();
    await pendingRequest(t);
    setNow("2026-06-20T09:00:00Z");
    expect(await fetchReminders(t)).toEqual([]);
  });

  it("are recorded once per day even when n8n replays the write-back", async () => {
    const { t } = setup();
    const { loanId } = await approvedLoan(t);
    setNow("2026-06-15T09:00:00Z");
    const report = (reminderDate: string, status = "sent") =>
      n8nRequest(t, "POST", "/n8n/reminders", { loanId, reminderDate, status });
    const reminderRows = async () =>
      (await events(t)).filter((event) => event.type === "loan.overdue");

    // Concurrent retries of the same write.
    const results = await Promise.all([1, 2, 3].map(async () => (await report("2026-06-15")).json()));
    expect(results.map((r) => r.result).sort()).toEqual(["duplicate", "duplicate", "recorded"]);
    expect(await reminderRows()).toHaveLength(1);
    expect(await fetchReminders(t)).toEqual([]);

    // The next day is a new reminder.
    setNow("2026-06-16T09:00:00Z");
    expect(await fetchReminders(t)).toHaveLength(1);
    await report("2026-06-16");
    expect(await reminderRows()).toHaveLength(2);
  });

  it("are offered again after a failure, then settle on success", async () => {
    const { t } = setup();
    const { loanId } = await approvedLoan(t);
    setNow("2026-06-15T09:00:00Z");
    const report = async (status: string) =>
      (
        await n8nRequest(t, "POST", "/n8n/reminders", { loanId, reminderDate: "2026-06-15", status })
      ).json();

    expect(await report("failed")).toEqual({ result: "recorded" });
    expect(await fetchReminders(t)).toHaveLength(1);
    expect(await report("sent")).toEqual({ result: "recorded" });
    expect(await fetchReminders(t)).toEqual([]);
  });

  it("are refused for days on which the loan was not late", async () => {
    const { t } = setup();
    const { loanId } = await approvedLoan(t);
    setNow("2026-06-15T09:00:00Z");
    for (const reminderDate of ["2026-06-12", "2026-06-16", "not-a-date"]) {
      const response = await n8nRequest(t, "POST", "/n8n/reminders", {
        loanId,
        reminderDate,
        status: "sent",
      });
      expect(response.status).toBe(422);
    }
  });
});

describe("workflow crash reports", () => {
  it("reach admins once per execution", async () => {
    const { t } = setup();
    const report = { executionId: "42", workflow: "Reminders", node: "Send", message: "Boom" };
    await n8nRequest(t, "POST", "/n8n/errors", report);
    await n8nRequest(t, "POST", "/n8n/errors", report);
    const admin = await signInAdmin(t);
    const { workflowErrors } = await admin.query(api.admin.listAutomationProblems);
    expect(workflowErrors).toMatchObject([{ workflow: "Reminders", message: "Boom" }]);
    expect(workflowErrors).toHaveLength(1);
  });
});
