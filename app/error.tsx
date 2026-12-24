"use client";

import { ErrorNotice } from "@/components/ErrorNotice";

type Props = { error: Error; reset: () => void };

export default function ErrorPage(props: Props) {
  return (
    <main className="px-5">
      <ErrorNotice {...props} home={{ href: "/", label: "Back to LendLoop" }} />
    </main>
  );
}
