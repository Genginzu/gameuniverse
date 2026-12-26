import { logger } from "@/lib/logger";
import { callInternalApi } from "@/lib/internal-api/callInternalApi";
import type { ListingContext, ListingResource } from "@/types/listing";
import { buildDefaultListingUrl } from "./url";

/**
 * Initial data of an ISR page, read from its public API route in-process
 * (no second function invocation). The page's own `revalidate` controls how
 * often it is refreshed. Never throws: a failure yields `undefined` and the
 * client fetches through SWR.
 */
export async function fetchInternalApi<TData>(path: string): Promise<TData | undefined> {
  try {
    const { ok, status, body } = await callInternalApi<TData>(path);
    if (!ok || body === null) {
      logger.warn("Internal API responded with an error status server-side", { path, status });
      return undefined;
    }
    return body;
  } catch (error) {
    logger.error("Failed to call internal API server-side", { path, error });
    return undefined;
  }
}

export function fetchListingDefault<TData, TFilters extends object = object>(
  resource: ListingResource<TFilters>,
  context: ListingContext
): Promise<TData | undefined> {
  return fetchInternalApi<TData>(buildDefaultListingUrl(resource, context));
}
