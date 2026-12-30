interface RateLimitRecord {
  count: number;
  resetAt: number;
}

/** Options for a bounded fixed-window rate limiter. */
export interface FixedWindowRateLimiterOptions {
  /** Length of one rate-limit window in milliseconds. */
  readonly windowMs: number;
  /** Maximum allowed requests per identity during one window. */
  readonly maxRequests: number;
  /** Maximum number of identities stored before new identities are rejected. */
  readonly maxTrackedIdentities?: number;
  /** Optional clock function, useful for deterministic tests. */
  readonly now?: () => number;
}

/** Minimal rate-limiter port used by the HTTP transport. */
export interface RateLimiter {
  /** Checks and records one request for the supplied direct-peer identity. */
  allow(identity: string): boolean;
  /** Current number of identities held in the in-memory limiter. */
  readonly trackedIdentityCount: number;
}

/**
 * Creates a bounded in-memory fixed-window rate limiter.
 *
 * The limiter is local to one Node process. New identities are rejected when
 * the tracking map is full and no expired entry can be reclaimed.
 *
 * @param options Window duration, per-identity request cap, and optional test settings.
 * @returns Rate limiter with exact identity checks and no queue.
 * @throws RangeError When a configured window, request, or identity limit is invalid.
 */
export function createFixedWindowRateLimiter(options: FixedWindowRateLimiterOptions): RateLimiter {
  const { windowMs, maxRequests } = options;
  const maxTrackedIdentities = options.maxTrackedIdentities ?? 10_000;
  const now = options.now ?? Date.now;

  if (!Number.isSafeInteger(windowMs) || windowMs < 1) {
    throw new RangeError("windowMs must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(maxRequests) || maxRequests < 1) {
    throw new RangeError("maxRequests must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(maxTrackedIdentities) || maxTrackedIdentities < 1) {
    throw new RangeError("maxTrackedIdentities must be a positive safe integer.");
  }

  const records = new Map<string, RateLimitRecord>();

  const removeExpired = (timestamp: number): void => {
    for (const [identity, record] of records) {
      if (record.resetAt <= timestamp) records.delete(identity);
    }
  };

  return {
    get trackedIdentityCount(): number {
      return records.size;
    },

    allow(identity: string): boolean {
      const normalizedIdentity = identity.trim();
      if (normalizedIdentity.length === 0) return false;

      const timestamp = now();
      const existing = records.get(normalizedIdentity);

      if (existing !== undefined && existing.resetAt > timestamp) {
        if (existing.count >= maxRequests) return false;
        existing.count += 1;
        return true;
      }

      if (existing !== undefined) records.delete(normalizedIdentity);

      if (records.size >= maxTrackedIdentities) {
        removeExpired(timestamp);
        if (records.size >= maxTrackedIdentities) return false;
      }

      records.set(normalizedIdentity, {
        count: 1,
        resetAt: timestamp + windowMs,
      });
      return true;
    },
  };
}
