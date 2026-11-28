import type { Clock } from "../clock.ts"
import { ApiError } from "./errors.ts"

export interface Limit {
  /** At most this many hits… */
  max: number
  /** …per window of this many milliseconds. */
  windowMs: number
}

/**
 * Fixed-window counters in memory (one instance serves the API; a restart forgets them, which only
 * forgives). Keys name what is limited: "code:email:ana@x.com", "code:ip:1.2.3.4"…
 */
export class RateLimiter {
  private readonly windows = new Map<string, { startedAt: number; hits: number }>()

  constructor(private readonly clock: Clock) {}

  /** Counts a hit; over the limit, fails with 429 and how long to wait. */
  hit(key: string, { max, windowMs }: Limit): void {
    const now = this.clock.now().getTime()
    if (this.windows.size > 50_000) this.prune(now, windowMs)
    let window = this.windows.get(key)
    if (!window || now - window.startedAt >= windowMs) {
      window = { startedAt: now, hits: 0 }
      this.windows.set(key, window)
    }
    window.hits += 1
    if (window.hits > max) {
      const seconds = Math.max(1, Math.ceil((window.startedAt + windowMs - now) / 1000))
      throw new ApiError(
        429,
        "rate_limited",
        `Too many requests. Try again in ${seconds} s.`,
        { "retry-after": String(seconds) }
      )
    }
  }

  private prune(now: number, windowMs: number): void {
    for (const [key, window] of this.windows)
      if (now - window.startedAt >= windowMs) this.windows.delete(key)
  }
}
