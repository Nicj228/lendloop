"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import { LoanList } from "./LoanList";
import { EmptyState, Loading, PageHeader } from "./ui";

export function MyRequests() {
  const loans = useQuery(api.loans.listMyRequests);
  return (
    <>
      <PageHeader title="My requests" />
      {!loans ? (
        <Loading />
      ) : loans.length === 0 ? (
        <EmptyState title="You have not asked for anything">
          Find something on the{" "}
          <Link href="/tools" className="font-semibold text-board underline">
            tool board
          </Link>{" "}
          and pick your dates.
        </EmptyState>
      ) : (
        <LoanList loans={loans} viewer="borrower" />
      )}
    </>
  );
}
