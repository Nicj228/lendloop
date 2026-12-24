import { auth } from "@clerk/nextjs/server";
import { AppShell } from "@/components/AppShell";

/** Spares visitors a page they cannot use. The data itself is protected in Convex. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await auth.protect();
  return <AppShell>{children}</AppShell>;
}
