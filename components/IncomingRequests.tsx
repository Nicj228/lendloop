"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { LoanList } from "./LoanList";
import { EmptyHook } from "./ToolBoard";
import { buttonStyle, EmptyState, PageHeader, RowsSkeleton } from "./ui";

export function IncomingRequests() {
  const loans = useQuery(api.loans.listIncoming);
  return (
    <>
      <PageHeader title="Incoming requests" intro="Neighbors who want to borrow your tools." />
      {!loans ? (
        <RowsSkeleton />
      ) : loans.length === 0 ? (
        <EmptyState
          title="No requests yet"
          art={<EmptyHook />}
          action={
            <Link href="/listings" className={buttonStyle("primary")}>
              Go to my listings
            </Link>
          }
        >
          When a neighbor asks for one of your tools, you get an email and the request appears here.
        </EmptyState>
      ) : (
        <LoanList loans={loans} viewer="lender" />
      )}
    </>
  );
}
