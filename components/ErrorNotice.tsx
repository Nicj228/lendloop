"use client";

import Link from "next/link";
import { messageFrom } from "@/lib/hooks";
import { Button, buttonStyle } from "./ui";

type Props = { error: Error; reset: () => void; home: { href: string; label: string } };

export function ErrorNotice({ error, reset, home }: Props) {
  return (
    <div className="mx-auto max-w-lg py-12 sm:py-20">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        We could not open this page
      </h1>
      <p className="mt-3 mb-7 text-lg text-muted">
        {messageFrom(error, "The link may be wrong, or the connection dropped. Try again in a moment.")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link href={home.href} className={buttonStyle("quiet")}>
          {home.label}
        </Link>
      </div>
    </div>
  );
}
