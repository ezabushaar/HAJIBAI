import { describe, expect, it } from "vitest";
import { hashApiKey, keyFromHeaders, newApiKey } from "../apps/dashboard/lib/core/api-key.js";

describe("api keys", () => {
  it("makes a key with a visible prefix and stores only a hash", () => {
    const { key, prefix, hash } = newApiKey();
    expect(prefix).toMatch(/^hjb_[a-z0-9]{6}$/);
    expect(key.startsWith(`${prefix}_`)).toBe(true);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).toBe(hashApiKey(key));
    expect(newApiKey().key).not.toBe(key);
  });

  it("reads the key from Authorization or x-api-key, and nothing else", () => {
    const { key } = newApiKey();
    expect(keyFromHeaders(new Headers({ authorization: `Bearer ${key}` }))).toBe(key);
    expect(keyFromHeaders(new Headers({ "x-api-key": key }))).toBe(key);
    expect(keyFromHeaders(new Headers({ authorization: `Basic ${key}` }))).toBeNull();
    expect(keyFromHeaders(new Headers({ authorization: "Bearer hjb_x" }))).toBeNull();
    expect(keyFromHeaders(new Headers())).toBeNull();
  });
});
