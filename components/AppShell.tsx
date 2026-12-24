"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  CalendarArrowDown,
  Inbox,
  LayoutGrid,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { api } from "@/convex/_generated/api";
import { useSubmit, useToday } from "@/lib/hooks";
import { ConnectionNotice } from "./ConnectionNotice";
import { Logo } from "./Logo";
import { NameForm } from "./NameForm";
import { SiteFooter } from "./SiteFooter";
import { ErrorText, RowsSkeleton } from "./ui";

type NavItem = {
  href: string;
  label: string;
  /** For the narrow tab bar on phones. */
  short: string;
  icon: LucideIcon;
  count?: { value: number; meaning: string; late?: boolean };
};

/** Creates the member's Convex row on first sign-in, then reports their profile. */
function useProfile() {
  const { isAuthenticated } = useConvexAuth();
  const ensure = useMutation(api.users.ensure);
  const { submit, error } = useSubmit();
  useEffect(() => {
    if (isAuthenticated) void submit(() => ensure());
  }, [isAuthenticated, ensure, submit]);
  const profile = useQuery(api.users.me, isAuthenticated ? {} : "skip");
  return { profile, error };
}

function useNavItems(ready: boolean, isAdmin: boolean): NavItem[] {
  const today = useToday();
  const attention = useQuery(api.loans.attention, ready ? { today } : "skip");
  const items: NavItem[] = [
    { href: "/tools", label: "Tool board", short: "Board", icon: LayoutGrid },
    { href: "/listings", label: "My listings", short: "Listings", icon: Wrench },
    {
      href: "/requests",
      label: "My requests",
      short: "Requests",
      icon: CalendarArrowDown,
      count: { value: attention?.overdue ?? 0, meaning: "overdue", late: true },
    },
    {
      href: "/incoming",
      label: "Incoming requests",
      short: "Incoming",
      icon: Inbox,
      count: { value: attention?.incoming ?? 0, meaning: "waiting for your answer" },
    },
  ];
  if (isAdmin) items.push({ href: "/admin", label: "Admin", short: "Admin", icon: ShieldCheck });
  return items;
}

function Count({ count, className = "" }: { count: NavItem["count"]; className?: string }) {
  if (!count?.value) return null;
  return (
    <span
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${count.late ? "bg-alert text-on-alert" : "bg-paint text-on-paint"} ${className}`}
    >
      {count.value > 99 ? "99+" : count.value}
      <span className="sr-only"> {count.meaning}</span>
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile, error } = useProfile();
  const pathname = usePathname();
  const items = useNavItems(Boolean(profile), profile?.role === "admin");
  const current = (href: string) => (pathname.startsWith(href) ? "page" : undefined);

  let content: React.ReactNode;
  if (!profile) content = error ? <ErrorText>{error}</ErrorText> : <RowsSkeleton rows={4} />;
  else if (!profile.displayName) content = <NameForm />;
  else content = children;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-paint px-4 py-3 font-semibold text-on-paint focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="on-board bg-board text-on-board">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 sm:px-8">
          <Logo href="/tools" />
          <nav aria-label="Main" className="hidden h-full gap-1 lg:flex">
            {items.map(({ href, label, count }) => (
              <Link
                key={href}
                href={href}
                aria-current={current(href)}
                className="flex items-center gap-2 border-y-3 border-transparent px-3 whitespace-nowrap text-on-board-muted transition-colors hover:text-on-board aria-[current=page]:border-b-paint aria-[current=page]:font-semibold aria-[current=page]:text-on-board"
              >
                {label}
                <Count count={count} />
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex">
            <UserButton
              appearance={{
                elements: {
                  userButtonTrigger: { width: "2.75rem", height: "2.75rem", justifyContent: "center" },
                  userButtonAvatarBox: { width: "2.25rem", height: "2.25rem" },
                },
              }}
            />
          </div>
        </div>
      </header>
      <ConnectionNotice />
      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
        {content}
      </main>
      <SiteFooter className="border-t border-line pb-20 text-muted lg:pb-0" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {items.map(({ href, short, icon: Icon, count }) => (
          <Link
            key={href}
            href={href}
            aria-current={current(href)}
            className="relative flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs text-muted aria-[current=page]:font-bold aria-[current=page]:text-action"
          >
            <span className="relative">
              <Icon aria-hidden className="size-6" />
              <Count count={count} className="absolute -top-2 left-3.5" />
            </span>
            {short}
          </Link>
        ))}
      </nav>
      <Toaster
        position="bottom-right"
        offset={{ bottom: "5.5rem", right: "1.5rem" }}
        mobileOffset={{ bottom: "5.5rem" }}
        toastOptions={{
          classNames: {
            toast: "!rounded-xl !border-0 !bg-ink !font-sans !text-base !text-canvas",
            error: "!bg-late-soft !text-late",
          },
        }}
      />
    </div>
  );
}
