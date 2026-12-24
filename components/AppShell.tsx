"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { api } from "@/convex/_generated/api";
import { useSubmit } from "@/lib/hooks";
import { NameForm } from "./NameForm";
import { ErrorText, Loading } from "./ui";
import { Wordmark } from "./Wordmark";

const LINKS = [
  { href: "/tools", label: "Tool board" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming requests" },
];
const ADMIN_LINK = { href: "/admin", label: "Admin" };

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

export function AppShell({ children }: { children: React.ReactNode }) {
  const { profile, error } = useProfile();
  const pathname = usePathname();
  const links = profile?.role === "admin" ? [...LINKS, ADMIN_LINK] : LINKS;

  let content: React.ReactNode;
  if (!profile) content = error ? <ErrorText>{error}</ErrorText> : <Loading />;
  else if (!profile.displayName) content = <NameForm />;
  else content = children;

  return (
    <>
      <header className="bg-board text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-5 pt-4 sm:px-8">
          <Wordmark />
          <div className="ml-auto flex h-11 items-center lg:order-last">
            <UserButton />
          </div>
          <nav
            aria-label="Main"
            className="-mx-5 flex w-[calc(100%+2.5rem)] gap-6 overflow-x-auto px-5 sm:mx-0 sm:w-full sm:px-0 lg:w-auto"
          >
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className="flex min-h-13 items-center border-b-4 border-transparent whitespace-nowrap hover:border-white/40 aria-[current=page]:border-paint aria-[current=page]:font-bold"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">{content}</main>
    </>
  );
}
