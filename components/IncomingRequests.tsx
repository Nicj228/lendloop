"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { LoanList } from "./LoanList";
import { EmptyState, Loading, PageHeader } from "./ui";

export function IncomingRequests() {
  const loans = useQuery(api.loans.listIncoming);
  return (
    <>
      <PageHeader title="Incoming requests" />
      {!loans ? (
        <Loading />
      ) : loans.length === 0 ? (
        <EmptyState title="No requests yet">
          When a neighbor asks for one of your tools, you get an email and the request appears here.
        </EmptyState>
      ) : (
        <LoanList loans={loans} viewer="lender" />
      )}
    </>
  );
}
