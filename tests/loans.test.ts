import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { approvedLoan, listDrill, requestLoan, setNow, setup, signIn } from "./helpers";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("requesting a loan", () => {
  it.each([
    ["in the past", "2026-06-09", "2026-06-12", "already passed"],
    ["ending before it starts", "2026-06-12", "2026-06-11", "on or after"],
    ["on an impossible day", "2026-06-31", "2026-07-02", "Pick a start"],
    ["that is too long", "2026-06-10", "2026-09-10", "at most 60 days"],
  ])("refuses a period %s", async (_label, start, end, message) => {
    const { t } = setup();
    const toolId = await listDrill(await signIn(t, "Lena"));
    await expect(requestLoan(await signIn(t, "Ben"), toolId, start, end)).rejects.toThrow(message);
  });

  it("refuses your own tool and a second pending request", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const ben = await signIn(t, "Ben");
    const toolId = await listDrill(lena);
    await expect(requestLoan(lena, toolId)).rejects.toThrow("your own tool");
    await requestLoan(ben, toolId);
    await expect(requestLoan(ben, toolId)).rejects.toThrow("already have a pending request");
  });

  it("refuses days that are already booked, including both end days", async () => {
    const { t } = setup();
    const { toolId } = await approvedLoan(t); // June 10 to 12
    const cara = await signIn(t, "Cara");
    await expect(requestLoan(cara, toolId, "2026-06-12", "2026-06-14")).rejects.toThrow("booked");
    await requestLoan(cara, toolId, "2026-06-13", "2026-06-14");
  });
});

describe("the loan lifecycle", () => {
  it("lets only one of two overlapping requests be approved", async () => {
    const { t } = setup();
    const lena = await signIn(t, "Lena");
    const toolId = await listDrill(lena);
    const first = await requestLoan(await signIn(t, "Ben"), toolId);
    const second = await requestLoan(await signIn(t, "Cara"), toolId, "2026-06-11", "2026-06-15");
    await lena.mutation(api.loans.approve, { loanId: first });
    await expect(lena.mutation(api.loans.approve, { loanId: second })).rejects.toThrow("lent out");
  });

  it("keeps an overdue tool unavailable until it is returned", async () => {
    const { t } = setup();
    const { lender, toolId, loanId } = await approvedLoan(t);
    const cara = await signIn(t, "Cara");
    setNow("2026-06-20T12:00:00Z");
    const book = () => requestLoan(cara, toolId, "2026-06-20", "2026-06-21");

    await expect(book()).rejects.toThrow("booked");
    expect(await t.query(api.tools.listPublic, { today: "2026-06-20" })).toEqual([]);

    await lender.mutation(api.loans.markReturned, { loanId });
    expect(await t.query(api.tools.listPublic, { today: "2026-06-20" })).toHaveLength(1);
    await book();
  });

  it("allows each decision only once", async () => {
    const { t } = setup();
    const { lender, loanId } = await approvedLoan(t);
    await expect(lender.mutation(api.loans.decline, { loanId })).rejects.toThrow("already approved");
    await lender.mutation(api.loans.markReturned, { loanId });
    await expect(lender.mutation(api.loans.markReturned, { loanId })).rejects.toThrow(
      "already returned",
    );
  });

  it("can be called off before it starts, but not after", async () => {
    const { t } = setup();
    const { borrower, lender, loanId, toolId } = await approvedLoan(t);
    await expect(borrower.mutation(api.loans.cancel, { loanId })).rejects.toThrow("has started");

    const later = await requestLoan(borrower, toolId, "2026-07-01", "2026-07-02");
    await lender.mutation(api.loans.approve, { loanId: later });
    await borrower.mutation(api.loans.cancel, { loanId: later });
  });

  it("blocks removing a tool that is lent out, and declines pending requests on removal", async () => {
    const { t } = setup();
    const { lender, borrower, toolId, loanId } = await approvedLoan(t);
    await expect(lender.mutation(api.tools.remove, { toolId })).rejects.toThrow("lent out");

    await lender.mutation(api.loans.markReturned, { loanId });
    await requestLoan(borrower, toolId, "2026-07-01", "2026-07-02");
    await lender.mutation(api.tools.remove, { toolId });
    expect((await borrower.query(api.loans.listMyRequests))[0].status).toBe("declined");
  });
});
