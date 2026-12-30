import { useState, useCallback } from "react";
import { useLoopStop } from "@/hooks/useLoopStop";
import { apiClient } from "@/lib/api-client";
import type { GlobalSyncMetascoreResult } from "@/types/global-sync";

export interface MetascoreState {
  isSyncing: boolean;
  totalSynced: number;
  totalNotFound: number;
  totalFailed: number;
  remaining: number;
  currentGame: string | null;
  /** A whole batch failed: Metacritic is most likely blocking the requests. */
  blocked: boolean;
  error: string | null;
}

interface MetascoreResponse {
  results?: GlobalSyncMetascoreResult[];
  done?: boolean;
  remaining?: number;
  error?: string;
}

const INITIAL_STATE: MetascoreState = {
  isSyncing: false,
  totalSynced: 0,
  totalNotFound: 0,
  totalFailed: 0,
  remaining: 0,
  currentGame: null,
  blocked: false,
  error: null,
};

export function useGlobalMetascoreSync(onGameSynced?: () => void) {
  const [state, setState] = useState<MetascoreState>(INITIAL_STATE);
  const stopRef = useLoopStop(state.isSyncing);

  const startSync = useCallback(async () => {
    stopRef.current = false;
    setState({ ...INITIAL_STATE, isSyncing: true });

    let synced = 0;
    let notFound = 0;
    // Failed lookups stay pending: skip them for the rest of this run.
    const skipIgdbIds: number[] = [];
    while (!stopRef.current) {
      try {
        const res = await apiClient.post<MetascoreResponse>("/api/admin/global-sync/metascore", {
          skipIgdbIds,
        });

        if (res.done) {
          setState((prev) => ({ ...prev, isSyncing: false, currentGame: null }));
          onGameSynced?.();
          return;
        }

        const results = res.results ?? [];
        for (const r of results) {
          if (r.status === "error") skipIgdbIds.push(r.igdbId);
          else if (r.status === "not_found") notFound++;
          synced += r.success ? 1 : 0;
        }

        const blocked = results.length > 0 && results.every((r) => r.status === "error");
        if (synced % 50 < results.length) onGameSynced?.();

        setState((prev) => ({
          ...prev,
          isSyncing: !blocked,
          totalSynced: synced,
          totalNotFound: notFound,
          totalFailed: skipIgdbIds.length,
          remaining: res.remaining ?? 0,
          currentGame: results[results.length - 1]?.name ?? null,
          blocked,
        }));
        if (blocked) return;
      } catch (err) {
        setState((prev) => ({
          ...prev,
          isSyncing: false,
          error: err instanceof Error ? err.message : "Sync failed",
        }));
        return;
      }
    }

    setState((prev) => ({ ...prev, isSyncing: false }));
    onGameSynced?.();
  }, [onGameSynced, stopRef]);

  const stopSync = useCallback(() => {
    stopRef.current = true;
  }, [stopRef]);

  return { metascoreState: state, startMetascoreSync: startSync, stopMetascoreSync: stopSync };
}
