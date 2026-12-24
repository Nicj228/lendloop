import Link from "next/link";

type Props = { href: string };

/** The mark is a loop hanging on a peg. */
export function Logo({ href }: Props) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-2.5 rounded-lg font-display text-xl font-extrabold tracking-tight text-on-board"
    >
      <svg viewBox="4 4 24 24" aria-hidden className="size-7">
        <path
          d="M21.5 11.2A7.5 7.5 0 1 0 23.5 16"
          fill="none"
          className="stroke-paint"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="16" cy="16" r="2.4" className="fill-on-board" />
      </svg>
      LendLoop
    </Link>
  );
}
