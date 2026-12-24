"use client";

import { ConvexError } from "convex/values";
import { useCallback, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { toIsoDate } from "@/convex/lib/dates";

function subscribeToMinutes(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

/** The current time, refreshed every minute. */
export const useNow = () => useSyncExternalStore(subscribeToMinutes, currentMinute, currentMinute);

/** Today's UTC date. Changes on its own at midnight, which refreshes the queries using it. */
export const useToday = () => toIsoDate(useNow());

/** The message our Convex functions wrote for people, if the error carries one. */
export function messageFrom(
  error: unknown,
  fallback = "That did not go through. Check your connection and try again.",
): string {
  if (error instanceof ConvexError) {
    const data = error.data as { message?: unknown };
    if (typeof data.message === "string") return data.message;
  }
  return fallback;
}

type SubmitOptions = {
  /** Shown as a toast when the action succeeds. */
  success?: string;
  /** Show errors as a toast, for actions that have no form to show them in. */
  toastError?: boolean;
};

/** Runs a mutation, tracks whether it is pending, and reports how it went. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (action: () => Promise<unknown>, options: SubmitOptions = {}): Promise<boolean> => {
      setPending(true);
      setError(null);
      try {
        await action();
        if (options.success) toast.success(options.success);
        return true;
      } catch (caught) {
        const message = messageFrom(caught);
        if (options.toastError) toast.error(message);
        else setError(message);
        return false;
      } finally {
        setPending(false);
      }
    },
    [],
  );

  return { submit, pending, error };
}
