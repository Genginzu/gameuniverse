"use client";

import { useCallback } from "react";
import useSWR from "swr";

export interface GameOverrideRow {
  id: string;
  game_id: string;
  field_name: string;
  modified_by: string | null;
  modified_at: string;
}

async function fetchOverrideRows(url: string): Promise<GameOverrideRow[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load overrides");
  const json = await res.json();
  return json.overrides ?? [];
}

/**
 * Field overrides of a game, shared through the SWR cache: the form indicators
 * (`useGameOverrides`) and the sync tab (`useGameSync`) read one request.
 */
export function useGameOverrideRows(gameId: string | undefined) {
  const { data, error, isLoading, mutate } = useSWR<GameOverrideRow[]>(
    gameId ? `/api/admin/games/${gameId}/overrides` : null,
    fetchOverrideRows,
    { revalidateOnFocus: false }
  );

  const refresh = useCallback(async () => {
    await mutate();
  }, [mutate]);

  return { rows: data, error: error as Error | undefined, isLoading, refresh };
}
