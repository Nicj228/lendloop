import { ConvexError } from "convex/values";

export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "INVALID"
  | "CONFLICT";

/** An expected error whose message is written for, and safe to show to, the user. */
export function appError(code: AppErrorCode, message: string) {
  return new ConvexError({ code, message });
}
