import { addDays, daysBetween, isIsoDate, type IsoDate } from "./dates";

export const MAX_LOAN_DAYS = 60;
export const MAX_DAYS_AHEAD = 365;

/**
 * What is wrong with a requested period, in words for the borrower, or null.
 * The request form uses it for instant feedback; the mutation uses it to decide.
 */
export function periodProblem(startDate: IsoDate, endDate: IsoDate, today: IsoDate): string | null {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) return "Pick a start and a return date.";
  if (startDate < today) return "The start date has already passed.";
  if (endDate < startDate) return "The return date must be on or after the start date.";
  if (daysBetween(startDate, endDate) >= MAX_LOAN_DAYS) {
    return `Loans can last at most ${MAX_LOAN_DAYS} days.`;
  }
  if (startDate > addDays(today, MAX_DAYS_AHEAD)) {
    return "Pick a start date within the next year.";
  }
  return null;
}
