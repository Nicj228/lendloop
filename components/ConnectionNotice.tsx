"use client";

import { useConvexConnectionState } from "convex/react";

/** Convex queues writes while offline, so say that instead of letting buttons look stuck. */
export function ConnectionNotice() {
  const { isWebSocketConnected, hasEverConnected, connectionRetries } = useConvexConnectionState();
  if (isWebSocketConnected || !hasEverConnected || connectionRetries < 2) return null;
  return (
    <p role="status" className="bg-wait-soft px-5 py-2.5 text-center font-semibold text-wait">
      You are offline. Changes will go through when the connection is back.
    </p>
  );
}
