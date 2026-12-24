"use client";

import { ErrorNotice } from "@/components/ErrorNotice";

type Props = { error: Error; reset: () => void };

/** Keeps the navigation on screen when one page fails. */
export default function AppErrorPage(props: Props) {
  return <ErrorNotice {...props} home={{ href: "/tools", label: "Go to the tool board" }} />;
}
