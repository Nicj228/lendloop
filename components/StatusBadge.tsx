import {
  Ban,
  CalendarCheck,
  Check,
  CircleAlert,
  Clock,
  Handshake,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import type { Availability } from "@/convex/lib/availability";
import { daysBetween, type IsoDate } from "@/convex/lib/dates";
import type { LoanView } from "@/convex/lib/loanView";
import { formatDay, plural } from "@/lib/format";

/** The one vocabulary for every status in the app: same word, color and icon everywhere. */
export type Status = { label: string; tone: keyof typeof TONES; icon: LucideIcon };

const TONES = {
  good: "bg-good-soft text-good",
  wait: "bg-wait-soft text-wait",
  out: "bg-out-soft text-out",
  late: "bg-late-soft text-late",
  neutral: "bg-sunken text-muted",
};

export function StatusBadge({ label, tone, icon: Icon }: Status) {
  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-md px-2 text-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      <Icon aria-hidden className="size-4" strokeWidth={2.25} />
      {label}
    </span>
  );
}

const CLOSED: Record<"pending" | "declined" | "cancelled" | "returned", Status> = {
  pending: { label: "Requested", tone: "wait", icon: Clock },
  declined: { label: "Declined", tone: "neutral", icon: X },
  cancelled: { label: "Cancelled", tone: "neutral", icon: Ban },
  returned: { label: "Returned", tone: "neutral", icon: Undo2 },
};

type LoanDates = Pick<LoanView, "status" | "startDate" | "endDate">;

export const isOverdue = ({ status, endDate }: Omit<LoanDates, "startDate">, today: IsoDate) =>
  status === "approved" && endDate < today;

/** The tool has left its owner's shelf. */
export const isOut = ({ status, startDate }: Omit<LoanDates, "endDate">, today: IsoDate) =>
  status === "approved" && startDate <= today;

export function loanStatus(loan: LoanDates, today: IsoDate): Status {
  if (loan.status !== "approved") return CLOSED[loan.status];
  if (isOverdue(loan, today)) {
    const days = plural(daysBetween(loan.endDate, today), "day");
    return { label: `${days} overdue`, tone: "late", icon: CircleAlert };
  }
  if (loan.startDate > today) return { label: "Approved", tone: "good", icon: CalendarCheck };
  if (loan.endDate === today) return { label: "Due today", tone: "wait", icon: Clock };
  return { label: "On loan", tone: "out", icon: Handshake };
}

export function toolStatus(availability: Availability, today: IsoDate): Status {
  if (availability.state === "on-loan") {
    // Whoever is waiting for the tool should not count on a date that has passed.
    return availability.dueDate < today
      ? { label: "Overdue", tone: "late", icon: CircleAlert }
      : { label: `On loan until ${formatDay(availability.dueDate)}`, tone: "out", icon: Handshake };
  }
  return { label: "Available", tone: "good", icon: Check };
}
