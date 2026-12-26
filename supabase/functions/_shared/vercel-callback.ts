/**
 * POSTs to an internal Vercel route, authenticated with the shared
 * EDGE_CALLBACK_SECRET (checked by `verifyEdgeCallbackSecret` on Vercel).
 * Used for work that must run in the Next.js app: logic that wasn't ported
 * to Deno, or ISR cache revalidation.
 */

import { logger } from "./logger.ts";

/** Bounded HTTP timeout for callbacks. */
const CALLBACK_TIMEOUT_MS = 20_000;

function getCallbackBase(): string | null {
  const url = Deno.env.get("VERCEL_CALLBACK_BASE_URL");
  if (!url) {
    logger.warn("VERCEL_CALLBACK_BASE_URL not set, skipping Vercel callback");
    return null;
  }
  return url.replace(/\/+$/, "");
}

function getCallbackSecret(): string | null {
  const secret = Deno.env.get("EDGE_CALLBACK_SECRET");
  if (secret) return secret;
  logger.warn("EDGE_CALLBACK_SECRET not set, skipping Vercel callback");
  return null;
}

export async function callVercel(path: string, body: unknown): Promise<void> {
  const base = getCallbackBase();
  const secret = getCallbackSecret();
  if (!base || !secret) return;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CALLBACK_TIMEOUT_MS);

  try {
    const response = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-edge-callback-secret": secret,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`${path} responded ${response.status}: ${text.slice(0, 200)}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.warn("Vercel callback failed", { path, error: message });
    throw error instanceof Error ? error : new Error(message);
  } finally {
    clearTimeout(timeoutId);
  }
}
