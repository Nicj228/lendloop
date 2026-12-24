"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { LoanList } from "./LoanList";
import { EmptyHook } from "./ToolBoard";
import { buttonStyle, EmptyState, PageHeader, RowsSkeleton } from "./ui";

export function MyRequests() {
  const loans = useQuery(api.loans.listMyRequests);
  return (
    <>
      <PageHeader title="My requests" intro="Everything you asked to borrow, and when it is due back." />
      {!loans ? (
        <RowsSkeleton />
      ) : loans.length === 0 ? (
        <EmptyState
          title="You have not asked for anything yet"
          art={<EmptyHook />}
          action={
            <Link href="/tools" className={buttonStyle("primary")}>
              Browse the tool board
            </Link>
          }
        >
          Find a tool, pick your days, and the owner gets an email right away.
        </EmptyState>
      ) : (
        <LoanList loans={loans} viewer="borrower" />
      )}
    </>
  );
}
