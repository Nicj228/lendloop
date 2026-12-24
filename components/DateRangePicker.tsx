"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { addDays, type IsoDate } from "@/convex/lib/dates";
import { MAX_DAYS_AHEAD } from "@/convex/lib/period";

export type Range = { start?: IsoDate; end?: IsoDate };
type Period = { startDate: IsoDate; endDate: IsoDate };

/* The calendar works with local `Date`s; the app with calendar days. Only y/m/d cross over. */
function toDate(day: IsoDate) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}
function toDay(date: Date): IsoDate {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** First pick sets the start, second the return. Picking earlier, or a third time, starts over. */
function nextRange({ start, end }: Range, day: IsoDate): Range {
  if (!start || end || day < start) return { start: day };
  return { start, end: day };
}

const navButton =
  "flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink aria-disabled:pointer-events-none aria-disabled:opacity-35";

type Props = {
  today: IsoDate;
  value: Range;
  booked: Period[];
  onChange: (range: Range) => void;
  labelledBy: string;
  describedBy: string;
};

export function DateRangePicker(props: Props) {
  const { today, value, booked, onChange } = props;
  const lastDay = addDays(today, MAX_DAYS_AHEAD);
  const bookedDays = booked.map(({ startDate, endDate }) => ({
    from: toDate(startDate),
    // An overdue tool is still out, so its days run on until today.
    to: toDate(endDate < today ? today : endDate),
  }));

  return (
    <div role="group" aria-labelledby={props.labelledBy} aria-describedby={props.describedBy}>
      <DayPicker
        mode="range"
        weekStartsOn={1}
        today={toDate(today)}
        startMonth={toDate(today)}
        endMonth={toDate(lastDay)}
        selected={{
          from: value.start ? toDate(value.start) : undefined,
          to: value.end ? toDate(value.end) : undefined,
        }}
        onSelect={(_range, day) => onChange(nextRange(value, toDay(day)))}
        disabled={[{ before: toDate(today) }, { after: toDate(lastDay) }, ...bookedDays]}
        modifiers={{ booked: bookedDays }}
        modifiersClassNames={{
          booked: "[&>button]:line-through [&>button]:decoration-late [&>button]:decoration-2",
        }}
        components={{
          Chevron: ({ orientation }) =>
            orientation === "left" ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />,
        }}
        classNames={{
          months: "relative",
          month_caption: "flex h-11 items-center pl-2 font-bold",
          nav: "absolute top-0 right-0 flex",
          button_previous: navButton,
          button_next: navButton,
          month_grid: "mt-1 w-full table-fixed border-collapse",
          weekday: "h-8 text-sm font-normal text-muted",
          day: "p-0 text-center",
          day_button:
            "h-11 w-full cursor-pointer rounded-lg tabular-nums hover:bg-sunken disabled:cursor-default disabled:text-muted disabled:opacity-60 disabled:hover:bg-transparent",
          today: "[&:not([aria-selected])>button]:font-bold [&:not([aria-selected])>button]:text-action",
          range_start:
            "rounded-l-lg bg-out-soft [&>button]:bg-action [&>button]:font-bold [&>button]:text-on-action [&>button]:hover:bg-action",
          range_middle: "bg-out-soft [&>button]:rounded-none",
          range_end:
            "rounded-r-lg bg-out-soft [&>button]:bg-action [&>button]:font-bold [&>button]:text-on-action [&>button]:hover:bg-action",
          hidden: "invisible",
        }}
      />
    </div>
  );
}
