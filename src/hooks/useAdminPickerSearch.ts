"use client";

import useSWR from "swr";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { fetcher } from "@/lib/swr/fetcher";
import { SEARCH_OVERLAY_MIN_QUERY_LENGTH } from "@/lib/utils/search-overlay-state";

/** Same threshold as the editorial global search. */
export const PICKER_MIN_QUERY_LENGTH = SEARCH_OVERLAY_MIN_QUERY_LENGTH;

/**
 * Debounced server-side search of an admin picker. Nothing is fetched below
 * the minimum length; `buildUrl` turns the query into the list route to call.
 */
export function useAdminPickerSearch<TResponse, TItem>(
  query: string,
  buildUrl: (query: string) => string,
  selectItems: (response: TResponse) => TItem[]
) {
  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, 300);
  const key = debounced.length >= PICKER_MIN_QUERY_LENGTH ? buildUrl(debounced) : null;
  const { data, error, isLoading } = useSWR<TResponse>(key, fetcher, {
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  return {
    tooShort: trimmed.length < PICKER_MIN_QUERY_LENGTH,
    results: key && data ? selectItems(data) : [],
    searching: isLoading || (trimmed.length >= PICKER_MIN_QUERY_LENGTH && debounced !== trimmed),
    failed: !!error,
  };
}
