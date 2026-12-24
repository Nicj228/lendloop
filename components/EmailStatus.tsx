"use client";

import { CircleAlert, Clock, MailCheck } from "lucide-react";
import type { LoanView } from "@/convex/lib/loanView";
import { describeEmail } from "@/lib/activity";
import { useNow } from "@/lib/hooks";

type Props = { item: LoanView["activity"][number]; loan: LoanView };

export function EmailStatus({ item, loan }: Props) {
  const now = useNow();
  const failed = item.status === "failed";
  const Icon = failed ? CircleAlert : item.status === "sent" ? MailCheck : Clock;
  return (
    <p className={`flex gap-1.5 text-sm ${failed ? "font-semibold text-late" : "text-muted"}`}>
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {describeEmail(item, loan, now)}
    </p>
  );
}
