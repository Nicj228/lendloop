"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { formatAgo } from "@/lib/format";
import { useNow, useSubmit } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import { LoanCard } from "./LoanCard";
import { Button, EmptyState, ErrorText, Loading, PageHeader } from "./ui";

export function AdminPanel() {
  const profile = useQuery(api.users.me);
  if (!profile) return <Loading />;
  // Convex refuses these queries to anyone else; this only avoids showing an error.
  if (profile.role !== "admin") {
    return <EmptyState title="Admins only">Your account cannot open this page.</EmptyState>;
  }
  return (
    <>
      <PageHeader title="Admin" />
      <p className="mb-10 max-w-2xl text-muted">
        To remove a listing, open it on the tool board and choose “Remove listing as admin”.
      </p>
      <AutomationProblems />
      <Members />
      <AllLoans />
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="mb-4 text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

const listStyle = "divide-y divide-line rounded-lg bg-white ring-1 ring-line";
const rowStyle = "flex flex-wrap items-center justify-between gap-3 p-4";

function AutomationProblems() {
  const problems = useQuery(api.admin.listAutomationProblems);
  const retry = useMutation(api.admin.retryEvent);
  const { submit, pending, error } = useSubmit();
  const now = useNow();

  if (!problems) return <Loading />;
  const { failedEvents, workflowErrors } = problems;
  return (
    <Section title="Automation problems">
      <ErrorText>{error}</ErrorText>
      {failedEvents.length + workflowErrors.length === 0 ? (
        <p>None. Every notification and reminder has gone out.</p>
      ) : (
        <ul className={listStyle}>
          {failedEvents.map((event) => (
            <li key={event._id} className={rowStyle}>
              <div className="min-w-0">
                <p className="font-semibold">
                  {event.type} for {event.toolName}
                </p>
                <p className="text-late wrap-anywhere">{event.error}</p>
                <p className="text-muted">{formatAgo(event.updatedAt, now)}</p>
              </div>
              {event.type !== "loan.overdue" && (
                <Button
                  tone="quiet"
                  disabled={pending}
                  onClick={() => void submit(() => retry({ eventId: event._id }))}
                >
                  Send again
                </Button>
              )}
            </li>
          ))}
          {workflowErrors.map((item) => (
            <li key={item._id} className={rowStyle}>
              <div className="min-w-0">
                <p className="font-semibold">
                  n8n workflow “{item.workflow}” stopped at “{item.node}”
                </p>
                <p className="text-late wrap-anywhere">{item.message}</p>
                <p className="text-muted">{formatAgo(item.createdAt, now)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Members() {
  const members = useQuery(api.admin.listMembers);
  const setTrusted = useMutation(api.admin.setTrustedLender);
  const { submit, pending, error } = useSubmit();

  if (!members) return <Loading />;
  return (
    <Section title="Members">
      <ErrorText>{error}</ErrorText>
      <ul className={listStyle}>
        {members.map((member) => (
          <li key={member._id} className={rowStyle}>
            <p>
              <LenderName name={member.displayName} trusted={member.trustedLender} />
              {member.role === "admin" && <span className="ml-2 text-muted">Admin</span>}
            </p>
            <Button
              tone="quiet"
              disabled={pending}
              onClick={() =>
                void submit(() =>
                  setTrusted({ userId: member._id, trusted: !member.trustedLender }),
                )
              }
            >
              {member.trustedLender ? "Remove Trusted Lender" : "Mark as Trusted Lender"}
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function AllLoans() {
  const { results, status, loadMore } = usePaginatedQuery(
    api.admin.listLoans,
    {},
    { initialNumItems: 20 },
  );
  return (
    <Section title="All loans">
      {status === "LoadingFirstPage" ? (
        <Loading />
      ) : results.length === 0 ? (
        <p>No loans yet.</p>
      ) : (
        <ul className="space-y-3">
          {results.map((loan) => (
            <LoanCard key={loan._id} loan={loan} viewer="admin" />
          ))}
        </ul>
      )}
      {status === "CanLoadMore" && (
        <Button tone="quiet" className="mt-4" onClick={() => loadMore(20)}>
          Show more
        </Button>
      )}
    </Section>
  );
}
