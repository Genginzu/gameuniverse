/**
 * Process-wide throttle and retry policy of the IGDB client. Every IGDB call of
 * a server instance goes through one queue (4 requests/s, 8 in flight, the
 * documented IGDB limits), whatever loop or route issued it.
 */

import { logger } from "@/lib/logger";

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const MAX_ATTEMPTS = 4;
const MAX_IN_FLIGHT = 8;
const MAX_RETRY_AFTER_MS = 10_000;

/** IGDB stayed throttled or failing after every retry: not the same as "no data". */
export class IgdbUnavailableError extends Error {
  constructor(
    readonly endpoint: string,
    readonly status: number
  ) {
    super(`IGDB ${endpoint} unavailable after ${MAX_ATTEMPTS} attempts (HTTP ${status})`);
    this.name = "IgdbUnavailableError";
  }
}

interface ThrottleConfig {
  /** Minimum gap between two request starts. */
  minIntervalMs: number;
  /** First retry delay, doubled at each attempt when IGDB sends no Retry-After. */
  retryBaseMs: number;
}

const isTest = process.env.NODE_ENV === "test";
const config: ThrottleConfig = {
  minIntervalMs: isTest ? 0 : 250,
  retryBaseMs: isTest ? 0 : 500,
};

/** Overrides the throttle timings (tests). */
export function configureIgdbThrottle(overrides: Partial<ThrottleConfig>): void {
  Object.assign(config, overrides);
}

let nextStartAt = 0;
let inFlight = 0;
const waiting: Array<() => void> = [];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function acquireSlot(): Promise<void> {
  while (inFlight >= MAX_IN_FLIGHT) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  inFlight++;
  const now = Date.now();
  const startAt = Math.max(now, nextStartAt);
  nextStartAt = startAt + config.minIntervalMs;
  if (startAt > now) await sleep(startAt - now);
}

function releaseSlot(): void {
  inFlight--;
  waiting.shift()?.();
}

function retryDelayMs(response: Response, attempt: number): number {
  const retryAfter = Number(response.headers?.get("retry-after"));
  if (retryAfter > 0) return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  return config.retryBaseMs * 2 ** attempt;
}

/**
 * Sends an IGDB request through the shared throttle. Retries 429 and 5xx with
 * backoff, then throws `IgdbUnavailableError`. A 401 calls `onUnauthorized`
 * (drop the cached token) and is retried once; `send` must read the token again.
 */
export async function throttledIgdbRequest(
  endpoint: string,
  send: () => Promise<Response>,
  onUnauthorized: () => void
): Promise<Response> {
  let tokenRefreshed = false;
  for (let attempt = 0; ; ) {
    await acquireSlot();
    let response: Response;
    try {
      response = await send();
    } finally {
      releaseSlot();
    }

    if (response.status === 401 && !tokenRefreshed) {
      tokenRefreshed = true;
      onUnauthorized();
      continue;
    }
    if (!RETRYABLE_STATUSES.has(response.status)) return response;

    attempt++;
    if (attempt >= MAX_ATTEMPTS) {
      logger.error("IGDB request failed after retries", { endpoint, status: response.status });
      throw new IgdbUnavailableError(endpoint, response.status);
    }
    await sleep(retryDelayMs(response, attempt - 1));
  }
}
