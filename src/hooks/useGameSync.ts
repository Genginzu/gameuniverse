"use client";

import { useCallback, useMemo, useState } from "react";
import { useGameOverrideRows } from "@/hooks/useGameOverrideRows";
import type { GameFieldOverride, TrackableField } from "@/types/admin-games";

export interface UseGameSyncReturn {
  /** Overrides currently loaded from the API */
  overrides: GameFieldOverride[];
  /** Whether overrides are being loaded */
  loadingOverrides: boolean;
  /** Field currently being synced (null if none) */
  syncingField: TrackableField | "all" | null;
  /** Sync a single field from IGDB */
  syncField: (field: TrackableField) => Promise<boolean>;
  /** Sync all fields from IGDB */
  syncAll: () => Promise<boolean>;
  /** Last error message */
  error: string | null;
  /** Reload overrides from the API */
  refreshOverrides: () => Promise<void>;
}

/**
 * Hook managing IGDB sync state for a game's field overrides.
 * Loads overrides on mount and exposes sync functions.
 *
 * Requirements: 3.1, 3.3, 3.4, 3.6
 */
export function useGameSync(gameId: string | undefined): UseGameSyncReturn {
  const { rows, error: loadError, isLoading, refresh } = useGameOverrideRows(gameId);
  const [syncingField, setSyncingField] = useState<TrackableField | "all" | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const overrides = useMemo<GameFieldOverride[]>(
    () =>
      (rows ?? []).map((o) => ({
        id: o.id,
        gameId: o.game_id,
        fieldName: o.field_name as TrackableField,
        modifiedBy: o.modified_by,
        modifiedAt: o.modified_at,
      })),
    [rows]
  );

  const fetchOverrides = useCallback(async () => {
    setSyncError(null);
    await refresh();
  }, [refresh]);

  const runSync = useCallback(
    async (target: TrackableField | "all", body: Record<string, unknown>): Promise<boolean> => {
      if (!gameId) return false;
      setSyncingField(target);
      setSyncError(null);
      try {
        const res = await fetch(`/api/admin/games/${gameId}/sync`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const errorBody = await res.json().catch(() => ({}));
          throw new Error(errorBody.error || "Sync failed");
        }
        await refresh();
        return true;
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : "Sync failed");
        return false;
      } finally {
        setSyncingField(null);
      }
    },
    [gameId, refresh]
  );

  const syncField = useCallback((field: TrackableField) => runSync(field, { field }), [runSync]);
  const syncAll = useCallback(() => runSync("all", {}), [runSync]);

  return {
    overrides,
    loadingOverrides: isLoading,
    syncingField,
    syncField,
    syncAll,
    error: syncError ?? loadError?.message ?? null,
    refreshOverrides: fetchOverrides,
  };
}
