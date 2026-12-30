"use client";

import useSWR from "swr";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { apiClient } from "@/lib/api-client";
import type { GameLinkCandidate } from "@/types/library-sync";

/** Paging through every IGDB match can outlast the default client timeout. */
const SEARCH_TIMEOUT_MS = 60000;

const fetchCandidates = (url: string) =>
  apiClient.get<GameLinkCandidate[]>(url, {
    timeout: SEARCH_TIMEOUT_MS,
    retryConfig: { maxAttempts: 1 },
  });

/** Debounced site + IGDB game search of the admin library-sync link dialog. */
export function useGameLinkSearch(query: string, locale: string, enabled: boolean) {
  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed, 350);
  const key =
    enabled && debounced.length >= 2
      ? `/api/admin/library-sync/game-search?q=${encodeURIComponent(debounced)}&locale=${locale}`
      : null;
  const { data, error, isLoading } = useSWR<GameLinkCandidate[]>(key, fetchCandidates, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  return {
    results: key ? (data ?? []) : [],
    searching: isLoading || (enabled && trimmed.length >= 2 && debounced !== trimmed),
    failed: !!error,
  };
}
