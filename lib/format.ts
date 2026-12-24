import type { IsoDate } from "@/convex/lib/dates";

const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export const formatDay = (date: IsoDate) => dayFormat.format(new Date(`${date}T00:00:00Z`));

export const formatPeriod = (start: IsoDate, end: IsoDate) =>
  start === end ? formatDay(start) : `${formatDay(start)} to ${formatDay(end)}`;

export const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

const relativeFormat = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

/** "2 days ago", "just now". */
export function formatAgo(timestamp: number, now: number): string {
  const minutes = Math.floor((now - timestamp) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return relativeFormat.format(-minutes, "minute");
  if (minutes < 24 * 60) return relativeFormat.format(-Math.floor(minutes / 60), "hour");
  return relativeFormat.format(-Math.floor(minutes / (24 * 60)), "day");
}
