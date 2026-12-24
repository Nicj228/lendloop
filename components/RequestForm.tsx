"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { findConflict } from "@/convex/lib/availability";
import type { IsoDate } from "@/convex/lib/dates";
import { periodProblem } from "@/convex/lib/period";
import { formatDay, formatPeriod, loanLength } from "@/lib/format";
import { useSubmit } from "@/lib/hooks";
import { DateRangePicker, type Range } from "./DateRangePicker";
import type { BoardTool } from "./ToolBoard";
import { Button, ErrorText, Field } from "./ui";

type Feedback = { text: string; isProblem: boolean; ready: boolean };

/** Explains the current selection. Uses the same rules as the server. */
function describeRange({ start, end }: Range, tool: BoardTool, today: IsoDate): Feedback {
  const hint = (text: string) => ({ text, isProblem: false, ready: false });
  const problem = (text: string) => ({ text, isProblem: true, ready: false });

  if (!start) return hint("Pick the first day.");
  if (!end) return hint(`From ${formatDay(start)}. Now pick the return day, or the same day again.`);

  const wrong = periodProblem(start, end, today);
  if (wrong) return problem(wrong);
  const conflict = findConflict(tool.bookedPeriods, { startDate: start, endDate: end }, today);
  if (conflict) {
    const booked = formatPeriod(conflict.startDate, conflict.endDate);
    return problem(`The tool is already booked ${booked}. Pick days before or after.`);
  }
  return { text: `${formatPeriod(start, end)}, ${loanLength(start, end)}`, isProblem: false, ready: true };
}

export function RequestForm({ tool, today }: { tool: BoardTool; today: IsoDate }) {
  const request = useMutation(api.loans.request);
  const { submit, pending, error } = useSubmit();
  const [range, setRange] = useState<Range>({});
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const feedback = describeRange(range, tool, today);
  const showProblem = feedback.isProblem || (submitted && !feedback.ready);

  async function send() {
    setSubmitted(true);
    const { start, end } = range;
    if (!feedback.ready || !start || !end) return;
    await submit(() => request({ toolId: tool._id, startDate: start, endDate: end, message }), {
      success: `Request sent to ${tool.lender.name}`,
    });
  }

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <div>
        <h2 id="dates" className="text-xl font-bold">
          When do you need it?
        </h2>
        <div className="mt-2">
          <DateRangePicker
            today={today}
            value={range}
            booked={tool.bookedPeriods}
            onChange={setRange}
            labelledBy="dates"
            describedBy="dates-feedback"
          />
        </div>
        <p
          id="dates-feedback"
          role="status"
          className={`mt-3 rounded-lg px-3 py-2.5 font-semibold ${showProblem ? "bg-late-soft text-late" : feedback.ready ? "bg-out-soft text-out" : "bg-sunken text-muted"}`}
        >
          {feedback.text}
        </p>
      </div>
      <Field label="Message (optional)" hint={`${300 - message.length} characters left`}>
        {(control) => (
          <textarea
            {...control}
            rows={2}
            maxLength={300}
            value={message}
            placeholder="What are you working on?"
            onChange={(event) => setMessage(event.target.value)}
          />
        )}
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" pending={pending} className="w-full">
        Send request
      </Button>
      <p className="text-sm text-muted">
        {tool.lender.name} gets an email. You see each other’s address once the loan is approved.
      </p>
    </form>
  );
}
