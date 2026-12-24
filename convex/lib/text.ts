import { appError } from "./errors";

/** Trims, collapses whitespace and enforces a length on user-provided text. */
export function cleanText(field: string, value: string, limits: { min: number; max: number }) {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length < limits.min) {
    throw appError("INVALID", `${field} needs at least ${limits.min} characters.`);
  }
  if (text.length > limits.max) {
    throw appError("INVALID", `${field} can be at most ${limits.max} characters.`);
  }
  return text;
}
