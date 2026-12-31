import { useState, useCallback } from "react";
import useSWR from "swr";
import { useTranslations } from "next-intl";
import { useBulkFieldSync } from "@/hooks/useBulkFieldSync";
import type { BulkGame } from "@/hooks/useBulkImport";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

// "All" mode syncs server-side by chunks: the list only previews the first rows, the total comes along.
const ALL_MODE_PREVIEW = 100;

// IGDB has no character background image: only the portrait is importable.
export type CharacterImportField = "image";

interface GamesResponse {
  games: BulkGame[];
  total: number;
}

export function useBulkImportCharacters(field: CharacterImportField = "image") {
  const t = useTranslations("bulkImportCharacters");
  const [batchSize, setBatchSize] = useState(20);

  const {
    data: fieldCounts,
    isLoading: countsLoading,
    mutate: refreshCounts,
  } = useSWR<Record<string, number>>("/api/admin/bulk-import-characters/fields", fetcher);

  const {
    data: gamesData,
    isLoading: gamesLoading,
    mutate: refreshGames,
  } = useSWR<GamesResponse>(
    `/api/admin/bulk-import-characters/characters?field=${field}&limit=${batchSize === 0 ? ALL_MODE_PREVIEW : batchSize}`,
    fetcher
  );

  const onSynced = useCallback(() => {
    refreshCounts(
      (prev) => (prev ? { ...prev, [field]: Math.max(0, (prev[field] ?? 0) - 1) } : prev),
      { revalidate: false }
    );
  }, [refreshCounts, field]);

  const onDone = useCallback(() => {
    refreshCounts();
    refreshGames();
  }, [refreshCounts, refreshGames]);

  const sync = useBulkFieldSync({
    endpoint: "/api/admin/bulk-import-characters/sync",
    field,
    t,
    games: gamesData?.games,
    total: gamesData?.total ?? 0,
    allMode: batchSize === 0,
    onSynced,
    onDone,
  });

  return {
    batchSize,
    setBatchSize,
    fieldCounts,
    countsLoading,
    games: gamesData?.games ?? [],
    gamesTotal: gamesData?.total ?? 0,
    gamesLoading,
    ...sync,
    refreshGames,
  };
}
