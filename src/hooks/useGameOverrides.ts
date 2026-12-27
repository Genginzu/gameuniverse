"use client";

import { useCallback, useMemo } from "react";
import { useGameOverrideRows } from "@/hooks/useGameOverrideRows";
import type { TrackableField } from "@/types/admin-games";

export interface UseGameOverridesReturn {
  /** Returns true if the field still has the original IGDB data (no override) */
  isIgdbField: (fieldName: TrackableField) => boolean;
  /** Whether overrides are being loaded */
  loading: boolean;
  /** Re-fetch overrides from the API (e.g. after saving the game) */
  refetchOverrides: () => Promise<void>;
}

/** Always returns false — used when the game has no igdb_id */
const ALWAYS_FALSE = () => false;

/**
 * Hook that loads field overrides for a game and exposes a function
 * to check whether a field still contains original IGDB data.
 *
 * If the game has no igdb_id, isIgdbField always returns false
 * (no indicator should be shown).
 *
 * Requirements: 6.1, 6.2, 6.3, 6.5
 */
export function useGameOverrides(
  gameId: string | undefined,
  igdbId: number | null | undefined
): UseGameOverridesReturn {
  const hasIgdb = !!igdbId;
  // On error, assume no overrides — indicators won't show.
  const { rows, isLoading, refresh } = useGameOverrideRows(hasIgdb ? gameId : undefined);

  const overriddenFields = useMemo(
    () => new Set((rows ?? []).map((row) => row.field_name)),
    [rows]
  );

  const isIgdbField = useCallback(
    (fieldName: TrackableField): boolean => {
      if (!hasIgdb) return false;
      return !overriddenFields.has(fieldName);
    },
    [hasIgdb, overriddenFields]
  );

  // No igdb_id → always false, no indicators
  if (!hasIgdb) {
    return { isIgdbField: ALWAYS_FALSE, loading: false, refetchOverrides: async () => {} };
  }

  return { isIgdbField, loading: isLoading, refetchOverrides: refresh };
}
