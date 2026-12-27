import { useState, useCallback } from "react";
import { useLoopStop } from "@/hooks/useLoopStop";
import { apiClient } from "@/lib/api-client";

interface MetascoreState {
  isSyncing: boolean;
  totalSynced: number;
  totalFailed: number;
  remaining: number;
  currentGame: string | null;
  lastSource: string | null;
  error: string | null;
}

interface MetascoreResult {
  success: boolean;
  igdbId: number;
  name: string;
  score: number | null;
  source: string;
  error?: string;
}

interface MetascoreResponse {
  results?: MetascoreResult[];
  done?: boolean;
  remaining?: number;
  error?: string;
}

export function useGlobalMetascoreSync(onGameSynced?: () => void) {
  const [state, setState] = useState<MetascoreState>({
    isSyncing: false,
    totalSynced: 0,
    totalFailed: 0,
    remaining: 0,
    currentGame: null,
    lastSource: null,
    error: null,
  });

  const stopRef = useLoopStop(state.isSyncing);

  const startSync = useCallback(async () => {
    stopRef.current = false;
    setState({
      isSyncing: true,
      totalSynced: 0,
      totalFailed: 0,
      remaining: 0,
      currentGame: null,
      lastSource: null,
      error: null,
    });

    let synced = 0;
    let failed = 0;

    while (!stopRef.current) {
      try {
        const res = await apiClient.post<MetascoreResponse>("/api/admin/global-sync/metascore", {});

        if (res.done) {
          setState((prev) => ({ ...prev, isSyncing: false, currentGame: null }));
          onGameSynced?.();
          return;
        }

        const results = res.results ?? [];
        for (const r of results) {
          if (r.success) synced++;
          else failed++;
        }

        const last = results[results.length - 1];
        if (synced % 50 < results.length) onGameSynced?.();

        setState((prev) => ({
          ...prev,
          totalSynced: synced,
          totalFailed: failed,
          remaining: res.remaining ?? 0,
          currentGame: last?.name ?? null,
          lastSource: last?.source ?? null,
        }));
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
  }, [onGameSynced]);

  const stopSync = useCallback(() => {
    stopRef.current = true;
  }, []);

  return { metascoreState: state, startMetascoreSync: startSync, stopMetascoreSync: stopSync };
}
