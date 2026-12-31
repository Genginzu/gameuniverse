"use client";

import useSWR from "swr";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import type { PlayerSearchResult } from "@/types/admin-achievements";

const SEARCH_DEBOUNCE_MS = 300;

export interface UseAdminPlayerSearchReturn {
  players: PlayerSearchResult[];
  isLoading: boolean;
  error: Error | undefined;
}

/**
 * Debounced admin player search (username or exact UUID). SWR keys each term
 * separately, so a slow answer to an older term never replaces the current one.
 */
export function useAdminPlayerSearch(query: string): UseAdminPlayerSearchReturn {
  const term = query.trim();
  const debouncedTerm = useDebouncedValue(term, SEARCH_DEBOUNCE_MS);
  const key = debouncedTerm
    ? `/api/admin/achievements/players/search?q=${encodeURIComponent(debouncedTerm)}`
    : null;
  const { data, error, isLoading } = useSWR<{ players: PlayerSearchResult[] }>(key);

  if (!term) return { players: [], isLoading: false, error: undefined };
  const isPending = term !== debouncedTerm;
  return {
    players: isPending ? [] : (data?.players ?? []),
    isLoading: isPending || isLoading,
    error: isPending ? undefined : error,
  };
}
