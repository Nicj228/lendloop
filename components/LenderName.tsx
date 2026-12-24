import { BadgeCheck } from "lucide-react";

export function LenderName({ name, trusted }: { name: string; trusted: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {name}
      {trusted && (
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-good">
          <BadgeCheck aria-hidden className="size-4" />
          Trusted Lender
        </span>
      )}
    </span>
  );
}
