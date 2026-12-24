"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/convex/lib/catalog";
import { formatPeriod } from "@/lib/format";
import { useSubmit } from "@/lib/hooks";
import { LenderName } from "./LenderName";
import type { BoardTool } from "./ToolBoard";
import { Button, Dialog, ErrorText, Field } from "./ui";

type Props = { tool: BoardTool; today: string; onClose: () => void };

export function ToolDialog({ tool, today, onClose }: Props) {
  const profile = useQuery(api.users.me);
  return (
    <Dialog title={tool.name} onClose={onClose}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        <dt className="text-muted">Category</dt>
        <dd>{CATEGORY_LABELS[tool.category]}</dd>
        <dt className="text-muted">Condition</dt>
        <dd>{CONDITION_LABELS[tool.condition]}</dd>
        <dt className="text-muted">Lender</dt>
        <dd>{tool.isMine ? "You" : <LenderName {...tool.lender} />}</dd>
        {tool.bookedPeriods.length > 0 && (
          <>
            <dt className="text-muted">Booked</dt>
            <dd>
              {tool.bookedPeriods.map(({ startDate, endDate }) => (
                <span key={startDate} className="block">
                  {formatPeriod(startDate, endDate)}
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
      {tool.description && <p className="mt-4 wrap-anywhere">{tool.description}</p>}
      <div className="mt-6 border-t border-line pt-6">
        {tool.isMine ? (
          <p>
            This is your tool. Edit it from{" "}
            <Link href="/listings" className="font-semibold text-board underline">
              My listings
            </Link>
            .
          </p>
        ) : (
          <RequestForm toolId={tool._id} today={today} />
        )}
      </div>
      {profile?.role === "admin" && !tool.isMine && (
        <AdminRemoval toolId={tool._id} onRemoved={onClose} />
      )}
    </Dialog>
  );
}

function RequestForm({ toolId, today }: { toolId: BoardTool["_id"]; today: string }) {
  const request = useMutation(api.loans.request);
  const { submit, pending, error } = useSubmit();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p role="status">
        <strong>Request sent.</strong> The lender has been asked. Follow it in{" "}
        <Link href="/requests" className="font-semibold text-board underline">
          My requests
        </Link>
        .
      </p>
    );
  }
  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSent(await submit(() => request({ toolId, startDate, endDate, message })));
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="From">
          {(props) => (
            <input
              {...props}
              type="date"
              required
              min={today}
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                if (event.target.value > endDate) setEndDate(event.target.value);
              }}
            />
          )}
        </Field>
        <Field label="Return on">
          {(props) => (
            <input
              {...props}
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
            />
          )}
        </Field>
      </div>
      <Field label="Message" hint="optional">
        {(props) => (
          <textarea
            {...props}
            rows={2}
            maxLength={300}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        )}
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={pending}>
        Send request
      </Button>
    </form>
  );
}

type RemovalProps = { toolId: BoardTool["_id"]; onRemoved: () => void };

function AdminRemoval({ toolId, onRemoved }: RemovalProps) {
  const removeTool = useMutation(api.admin.removeTool);
  const { submit, pending, error } = useSubmit();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mt-6 space-y-3 border-t border-line pt-6">
      <ErrorText>{error}</ErrorText>
      {confirming ? (
        <>
          <p>Pending requests for this tool will be declined.</p>
          <div className="flex gap-2">
            <Button
              tone="danger"
              disabled={pending}
              onClick={async () => {
                if (await submit(() => removeTool({ toolId }))) onRemoved();
              }}
            >
              Yes, remove listing
            </Button>
            <Button tone="quiet" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </div>
        </>
      ) : (
        <Button tone="danger" onClick={() => setConfirming(true)}>
          Remove listing as admin
        </Button>
      )}
    </div>
  );
}
