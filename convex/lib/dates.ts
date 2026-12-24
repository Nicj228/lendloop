/**
 * Loan periods are calendar days, not instants, so they are stored as ISO
 * `YYYY-MM-DD` strings. These sort and compare correctly as plain strings.
 * "Today" is always the UTC day, on the server and in the browser.
 */
export type IsoDate = string;

const DAY_MS = 24 * 60 * 60 * 1000;

const toUtcMs = (date: IsoDate) => Date.parse(`${date}T00:00:00Z`);

export function toIsoDate(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toUtcMs(value);
  // The round trip rejects impossible days such as 2026-02-30.
  return !Number.isNaN(ms) && toIsoDate(ms) === value;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return toIsoDate(toUtcMs(date) + days * DAY_MS);
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}
