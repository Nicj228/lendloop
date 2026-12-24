import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../convex/_generated/api";
import {
  approvedLoan,
  drill,
  listDrill,
  requestLoan,
  setup,
  signIn,
  signInAdmin,
  TODAY,
} from "./helpers";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("signed-out visitors", () => {
  it("see only the name and category of available tools", async () => {
    const { t } = setup();
    await approvedLoan(t);
    const lender = await signIn(t, "Olga");
    await lender.mutation(api.tools.create, { ...drill, name: "Tent", category: "camping" });

    // The drill is on loan, so only the tent shows, with exactly these two fields.
    expect(await t.query(api.tools.listPublic, { today: TODAY })).toEqual([
      { name: "Tent", category: "camping" },
    ]);
  });

  it("cannot read or write anything else", async () => {
    const { t } = setup();
    const { toolId, loanId } = await approvedLoan(t);
    const calls = [
      () => t.query(api.tools.browse, { today: TODAY }),
      () => t.query(api.tools.listMine, { today: TODAY }),
      () => t.query(api.loans.listMyRequests),
      () => t.query(api.loans.listIncoming),
      () => t.query(api.loans.get, { loanId }),
      () => t.query(api.loans.attention, { today: TODAY }),
      () => t.query(api.tools.get, { toolId, today: TODAY }),
      () => t.query(api.admin.listMembers),
      () => t.mutation(api.tools.create, drill),
      () => t.mutation(api.tools.remove, { toolId }),
      () => t.mutation(api.loans.markReturned, { loanId }),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow("Sign in to continue");
  });
});

describe("listings", () => {
  it("can be edited and removed by their owner", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const toolId = await listDrill(lena);
    await lena.mutation(api.tools.update, { toolId, ...drill, name: "Hammer drill" });
    expect(await lena.query(api.tools.listMine, { today: TODAY })).toMatchObject([
      { name: "Hammer drill" },
    ]);
    await lena.mutation(api.tools.remove, { toolId });
    expect(await lena.query(api.tools.listMine, { today: TODAY })).toEqual([]);
  });

  it("cannot be edited or removed by another user", async () => {
    const { t } = setup();
    const toolId = await listDrill(await signIn(t, "Lena"));
    const mallory = await signIn(t, "Mallory");
    await expect(
      mallory.mutation(api.tools.update, { toolId, ...drill, name: "Mine now" }),
    ).rejects.toThrow("your own listings");
    await expect(mallory.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "your own listings",
    );
  });

  it("never expose the lender's email or id to browsers", async () => {
    const { t } = setup();
    await listDrill(await signIn(t, "Lena"));
    const ben = await signIn(t, "Ben");
    const [tool] = await ben.query(api.tools.browse, { today: TODAY });
    expect(tool.lender).toEqual({ name: "Lena T.", trusted: false });
    expect(JSON.stringify(tool)).not.toContain("lena@example.com");
  });
});

describe("loans", () => {
  it("can be approved or declined only by the lender", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const ben = await signIn(t, "Ben");
    const mallory = await signIn(t, "Mallory");
    const loanId = await requestLoan(ben, await listDrill(lena));

    for (const action of [api.loans.approve, api.loans.decline]) {
      await expect(ben.mutation(action, { loanId })).rejects.toThrow("Only the lender");
      // A stranger cannot even learn that the loan exists.
      await expect(mallory.mutation(action, { loanId })).rejects.toThrow("Loan not found");
    }
    await lena.mutation(api.loans.approve, { loanId });
    expect(await ben.query(api.loans.listMyRequests)).toMatchObject([{ status: "approved" }]);
  });

  it("can be marked returned only by the lender", async () => {
    const { t } = setup();
    const { lender, borrower, loanId } = await approvedLoan(t);
    await expect(borrower.mutation(api.loans.markReturned, { loanId })).rejects.toThrow(
      "Only the lender",
    );
    await lender.mutation(api.loans.markReturned, { loanId });
    expect(await lender.query(api.loans.listIncoming)).toMatchObject([{ status: "returned" }]);
  });

  it("are listed only to their two parties", async () => {
    const { t } = setup();
    await approvedLoan(t);
    const mallory = await signIn(t, "Mallory");
    expect(await mallory.query(api.loans.listIncoming)).toEqual([]);
    expect(await mallory.query(api.loans.listMyRequests)).toEqual([]);
  });

  it("can be opened by their parties and, without private details, by admins", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const ben = await signIn(t, "Ben");
    const toolId = await listDrill(lena);
    const loanId = await ben.mutation(api.loans.request, {
      toolId,
      startDate: TODAY,
      endDate: TODAY,
      message: "For my shelves",
    });
    await lena.mutation(api.loans.approve, { loanId });

    const open = (session: typeof lena) => session.query(api.loans.get, { loanId });
    expect(await open(lena)).toMatchObject({
      viewer: "lender",
      loan: { message: "For my shelves", contactEmail: "ben@example.com" },
    });
    expect(await open(ben)).toMatchObject({ viewer: "borrower" });
    await expect(open(await signIn(t, "Mallory"))).rejects.toThrow("Loan not found");
    expect(await open(await signInAdmin(t))).toMatchObject({
      viewer: "admin",
      loan: { message: "", contactEmail: null },
    });
  });

  it("count only what waits for the caller", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const ben = await signIn(t, "Ben");
    const loanId = await requestLoan(ben, await listDrill(lena));
    const count = (session: typeof lena, today = TODAY) =>
      session.query(api.loans.attention, { today });

    expect(await count(lena)).toEqual({ incoming: 1, overdue: 0 });
    expect(await count(ben)).toEqual({ incoming: 0, overdue: 0 });
    await lena.mutation(api.loans.approve, { loanId });
    expect(await count(lena, "2026-06-20")).toEqual({ incoming: 0, overdue: 0 });
    expect(await count(ben, "2026-06-20")).toEqual({ incoming: 0, overdue: 1 });
  });

  it("share contact emails only while approved", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const ben = await signIn(t, "Ben");
    const loanId = await requestLoan(ben, await listDrill(lena));
    const contact = async () => (await ben.query(api.loans.listMyRequests))[0].contactEmail;

    expect(await contact()).toBeNull();
    await lena.mutation(api.loans.approve, { loanId });
    expect(await contact()).toBe("lena@example.com");
    await lena.mutation(api.loans.markReturned, { loanId });
    expect(await contact()).toBeNull();
  });
});

describe("admins", () => {
  it("can remove any listing, see all loans and mark trusted lenders", async () => {
    const { t } = setup();
    const { lender, toolId } = await approvedLoan(t);
    const admin = await signInAdmin(t);

    const loans = await admin.query(api.admin.listLoans, {
      paginationOpts: { numItems: 10, cursor: null },
    });
    expect(loans.page).toHaveLength(1);

    const lena = (await lender.query(api.users.me))!;
    await admin.mutation(api.admin.setTrustedLender, { userId: lena._id, trusted: true });
    expect(await lender.query(api.users.me)).toMatchObject({ trustedLender: true });

    await admin.mutation(api.admin.removeTool, { toolId });
    expect(await admin.query(api.tools.browse, { today: TODAY })).toEqual([]);
    // The drill still has to come back, so the loan stays open.
    expect(await lender.query(api.loans.listIncoming)).toMatchObject([{ status: "approved" }]);
  });

  it("cannot act on loans or edit listings that are not theirs", async () => {
    const { t } = setup();
    const { toolId, loanId } = await approvedLoan(t);
    const admin = await signInAdmin(t);
    await expect(admin.mutation(api.loans.markReturned, { loanId })).rejects.toThrow("not found");
    await expect(admin.mutation(api.tools.update, { toolId, ...drill })).rejects.toThrow(
      "your own listings",
    );
  });

  it("are the only ones who can call admin functions", async () => {
    const { t } = setup();
    const { lender, toolId } = await approvedLoan(t);
    const userId = (await lender.query(api.users.me))!._id;
    const [event] = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    const calls = [
      () =>
        lender.query(api.admin.listLoans, { paginationOpts: { numItems: 10, cursor: null } }),
      () => lender.query(api.admin.listMembers),
      () => lender.query(api.admin.listAutomationProblems),
      () => lender.mutation(api.admin.setTrustedLender, { userId, trusted: true }),
      () => lender.mutation(api.admin.removeTool, { toolId }),
      () => lender.mutation(api.admin.retryEvent, { eventId: event._id }),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow("Only admins");
  });
});
