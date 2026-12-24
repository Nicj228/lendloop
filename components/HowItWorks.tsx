import { Mail } from "lucide-react";
import { loanStatus, StatusBadge, toolStatus } from "./StatusBadge";
import { ToolTile } from "./ToolSilhouette";

const panel = "rounded-xl bg-surface p-5 ring-1 ring-line";

/** Small, static pieces of the real interface. The step text says the same in words. */
const STEPS = [
  {
    title: "Hang up a tool",
    text: "Add a name, a category and its condition. It takes a minute, and you can take it down whenever you like.",
    piece: (
      <div className={`flex items-center gap-4 ${panel}`}>
        <ToolTile category="power-tools" />
        <div className="space-y-1.5">
          <p className="font-bold">Cordless drill</p>
          <StatusBadge {...toolStatus({ state: "available", nextLoanStart: null }, "")} />
        </div>
      </div>
    ),
  },
  {
    title: "Agree on the days",
    text: "Neighbors ask for the days they need. The owner says yes or no, and only then do you see each other’s email.",
    piece: (
      <div className={panel}>
        <div className="flex items-center justify-between gap-4">
          <p className="font-bold">Friday to Sunday</p>
          <StatusBadge {...loanStatus({ status: "pending", startDate: "", endDate: "" }, "")} />
        </div>
        <div className="mt-4 grid grid-cols-7 gap-y-1 text-center text-sm">
          {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
            <span key={index} className="text-muted">
              {day}
            </span>
          ))}
          {[8, 9, 10, 11, 12, 13, 14].map((day) => (
            <span
              key={day}
              className={`py-1.5 ${day < 12 ? "" : "bg-action font-bold text-on-action"} ${day === 12 ? "rounded-l-lg" : ""} ${day === 14 ? "rounded-r-lg" : ""}`}
            >
              {day}
            </span>
          ))}
        </div>
      </div>
    ),
  },
  {
    title: "Get it back",
    text: "If the return date passes, we email the borrower every day, so you never have to chase a neighbor yourself.",
    piece: (
      <div className={`flex gap-4 ${panel}`}>
        <Mail className="mt-0.5 size-6 shrink-0 text-action" />
        <div>
          <p className="font-bold">Please return the cordless drill</p>
          <p className="mt-1 text-muted">It was due back yesterday.</p>
        </div>
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <section
      aria-labelledby="how"
      className="mx-auto grid max-w-6xl gap-x-16 gap-y-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[18rem_1fr]"
    >
      <div>
        <h2 id="how" className="text-4xl leading-tight font-extrabold tracking-tight lg:sticky lg:top-12">
          From the shelf to next door and back
        </h2>
      </div>
      <ol className="space-y-12">
        {STEPS.map(({ title, text, piece }, index) => (
          <li key={title} className="grid items-center gap-x-10 gap-y-5 md:grid-cols-[1fr_20rem]">
            <div>
              <h3 className="text-2xl font-bold">
                {index + 1}. {title}
              </h3>
              <p className="mt-2 max-w-md text-lg leading-relaxed text-muted">{text}</p>
            </div>
            <div aria-hidden>{piece}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
