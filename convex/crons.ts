import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "flag automation events without a receipt",
  { minutes: 15 },
  internal.automation.delivery.failOverdueEvents,
);

export default crons;
