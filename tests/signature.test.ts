import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { sign, verify } from "../convex/lib/signature";

const SECRET = "s3cret";
const NOW = 1_780_000_000_000;
const timestamp = String(NOW / 1000);
const parts = { timestamp, scope: "POST /n8n/receipts", body: '{"a":"é"}' };

describe("HMAC signatures", () => {
  it("matches an independent implementation (what the n8n Crypto node computes)", async () => {
    const expected = createHmac("sha256", SECRET)
      .update(`v1:${timestamp}:${parts.scope}:${parts.body}`)
      .digest("hex");
    expect(await sign(SECRET, parts)).toBe(`v1=${expected}`);
  });

  it("accepts a valid signature", async () => {
    const signature = await sign(SECRET, parts);
    expect(await verify(SECRET, { ...parts, signature }, NOW)).toEqual({ ok: true });
  });

  it.each([
    ["body", { body: '{"a":"b"}' }],
    ["scope", { scope: "POST /n8n/reminders" }],
    ["timestamp", { timestamp: String(NOW / 1000 + 1) }],
  ])("rejects a changed %s", async (_field, change) => {
    const signature = await sign(SECRET, parts);
    expect(await verify(SECRET, { ...parts, ...change, signature }, NOW)).toEqual({
      ok: false,
      reason: "mismatch",
    });
  });

  it("rejects another secret", async () => {
    const signature = await sign("other", parts);
    expect(await verify(SECRET, { ...parts, signature }, NOW)).toMatchObject({ ok: false });
  });

  it.each([-301, 301])("rejects a timestamp %i seconds away", async (offset) => {
    const signature = await sign(SECRET, parts);
    expect(await verify(SECRET, { ...parts, signature }, NOW + offset * 1000)).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("rejects missing and malformed headers", async () => {
    expect(await verify(SECRET, { ...parts, signature: null }, NOW)).toMatchObject({
      reason: "missing",
    });
    expect(await verify(SECRET, { ...parts, signature: "v1=zz" }, NOW)).toMatchObject({
      reason: "malformed",
    });
  });
});
