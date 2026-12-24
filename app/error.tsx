"use client";

import { Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-bold">This page could not load</h1>
      <p className="mt-3 mb-6 text-muted">
        LendLoop lost contact with its server. Check your connection, then try again.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
