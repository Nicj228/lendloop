"use client";

import { ConvexError } from "convex/values";
import { useCallback, useState, useSyncExternalStore } from "react";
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

function messageFrom(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data as { message?: unknown };
    if (typeof data.message === "string") return data.message;
  }
  return "That did not go through. Check your connection and try again.";
}

/** Runs a mutation while tracking whether it is pending and what went wrong. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (caught) {
      setError(messageFrom(caught));
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  return { submit, pending, error };
}
