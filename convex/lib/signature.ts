/**
 * Request signing shared by both directions of the n8n integration.
 *
 *   signature = "v1=" + hex(HMAC-SHA256(secret, "v1:{timestamp}:{scope}:{body}"))
 *
 * - `timestamp` (unix seconds) limits replays to a short window.
 * - `scope` names the operation, so a signature captured on one endpoint is
 *   useless on another. Inbound it is "METHOD /path"; outbound it is WEBHOOK_SCOPE.
 */
export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const SIGNATURE_HEADER = "x-lendloop-signature";
export const WEBHOOK_SCOPE = "loan-notifications";
export const MAX_CLOCK_SKEW_SECONDS = 5 * 60;

const VERSION = "v1";
const encoder = new TextEncoder();

type SignedParts = { timestamp: string; scope: string; body: string };

const canonicalMessage = ({ timestamp, scope, body }: SignedParts) =>
  encoder.encode(`${VERSION}:${timestamp}:${scope}:${body}`);

function importKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

const toHex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

function fromHex(hex: string) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export async function sign(secret: string, parts: SignedParts): Promise<string> {
  const key = await importKey(secret, "sign");
  return `${VERSION}=${toHex(await crypto.subtle.sign("HMAC", key, canonicalMessage(parts)))}`;
}

export type VerificationResult =
  | { ok: true }
  | { ok: false; reason: "missing" | "malformed" | "expired" | "mismatch" };

export async function verify(
  secret: string,
  request: { timestamp: string | null; signature: string | null; scope: string; body: string },
  nowMs: number,
): Promise<VerificationResult> {
  const { timestamp, signature, scope, body } = request;
  if (!timestamp || !signature) return { ok: false, reason: "missing" };

  const hex = /^v1=([0-9a-f]{64})$/.exec(signature)?.[1];
  if (!hex || !/^\d{1,12}$/.test(timestamp)) return { ok: false, reason: "malformed" };

  if (Math.abs(nowMs / 1000 - Number(timestamp)) > MAX_CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: "expired" };
  }

  // crypto.subtle.verify compares in constant time.
  const key = await importKey(secret, "verify");
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    fromHex(hex),
    canonicalMessage({ timestamp, scope, body }),
  );
  return valid ? { ok: true } : { ok: false, reason: "mismatch" };
}
