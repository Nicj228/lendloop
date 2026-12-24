import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ToolSilhouette } from "@/components/ToolSilhouette";
import { heroButton } from "@/lib/styles";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="on-board pegboard min-h-dvh px-5 py-5 sm:px-8">
      <Logo href="/" />
      <main className="mx-auto max-w-xl py-20 text-on-board">
        <ToolSilhouette category="hand-tools" out className="size-28" />
        <h1 className="mt-8 text-4xl font-extrabold tracking-tight sm:text-5xl">
          Nothing hangs here
        </h1>
        <p className="mt-4 mb-8 text-xl">This page does not exist, or it has moved.</p>
        <Link href="/" className={heroButton}>
          Back to LendLoop
        </Link>
      </main>
    </div>
  );
}
