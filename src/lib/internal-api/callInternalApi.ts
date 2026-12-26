import { cache } from "react";
import { NextRequest } from "next/server";
import { runAsAnonymous } from "./anonymousScope";
import { resolveInternalRoute } from "./routes";

/** Placeholder origin: the request never leaves the process. */
const INTERNAL_ORIGIN = "http://internal.gamersuniverse";

export interface InternalApiResult<T> {
  status: number;
  ok: boolean;
  body: T | null;
}

async function invoke<T>(path: string): Promise<InternalApiResult<T>> {
  const url = new URL(path, INTERNAL_ORIGIN);
  const route = resolveInternalRoute(url.pathname);
  if (!route) {
    throw new Error(`No in-process route registered for ${url.pathname}`);
  }
  const { GET } = await route.load();
  const response = await runAsAnonymous(() =>
    GET(new NextRequest(url), { params: Promise.resolve(route.params) })
  );
  const body = response.headers.get("content-type")?.includes("application/json")
    ? ((await response.json()) as T)
    : null;
  return { status: response.status, ok: response.ok, body };
}

/**
 * Runs a public API route handler in the current process, as a signed-out
 * visitor, and returns its JSON. It replaces the server-side HTTP self-calls
 * (`fetch(NEXT_PUBLIC_BASE_URL + "/api/...")`), which billed a second Vercel
 * function per page render. Memoized per request, so a page and its
 * `generateMetadata` share one call.
 */
export const callInternalApi: <T>(path: string) => Promise<InternalApiResult<T>> = cache(invoke);
