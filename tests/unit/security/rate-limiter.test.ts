import { describe, expect, it } from "vitest";
import { createFixedWindowRateLimiter } from "../../../src/security/rate-limiter.js";

describe("createFixedWindowRateLimiter", () => {
  it("allows the configured number of requests and resets after the window", () => {
    let timestamp = 1_000;
    const limiter = createFixedWindowRateLimiter({
      windowMs: 100,
      maxRequests: 2,
      now: () => timestamp,
    });

    expect(limiter.allow("peer-a")).toBe(true);
    expect(limiter.allow("peer-a")).toBe(true);
    expect(limiter.allow("peer-a")).toBe(false);
    timestamp += 100;
    expect(limiter.allow("peer-a")).toBe(true);
  });

  it("does not grow beyond the tracked-identity ceiling", () => {
    const limiter = createFixedWindowRateLimiter({
      windowMs: 10_000,
      maxRequests: 5,
      maxTrackedIdentities: 1,
      now: () => 1_000,
    });

    expect(limiter.allow("peer-a")).toBe(true);
    expect(limiter.allow("peer-b")).toBe(false);
    expect(limiter.trackedIdentityCount).toBe(1);
  });

  it("reclaims expired identities before rejecting a new peer", () => {
    let timestamp = 1_000;
    const limiter = createFixedWindowRateLimiter({
      windowMs: 100,
      maxRequests: 5,
      maxTrackedIdentities: 1,
      now: () => timestamp,
    });

    expect(limiter.allow("peer-a")).toBe(true);
    timestamp += 100;
    expect(limiter.allow("peer-b")).toBe(true);
    expect(limiter.trackedIdentityCount).toBe(1);
  });

  it("rejects blank identities", () => {
    const limiter = createFixedWindowRateLimiter({ windowMs: 100, maxRequests: 2 });
    expect(limiter.allow(" ")).toBe(false);
  });
});
