import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useLoopStop } from "@/hooks/useLoopStop";
import { readSseEvents, type SseEvent } from "@/lib/utils/readSseEvents";
import type { BulkGame, GameSyncStatus } from "@/hooks/useBulkImport";

interface BulkFieldSyncOptions {
  endpoint: string;
  field: string;
  /** Translator of the page namespace (`syncStarted`, `syncDone`, `syncFailed`, `syncAborted`). */
  t: (key: string, values?: Record<string, number>) => string;
  games: BulkGame[] | undefined;
  total: number;
  /** "All" mode: the server walks every row missing the field, one chunk per request. */
  allMode: boolean;
  onSynced: () => void;
  onDone: () => void;
}

/** Runs a bulk field sync over SSE; "all" mode chains chunks through `nextCursor`. */
export function useBulkFieldSync(options: BulkFieldSyncOptions) {
  const { endpoint, field, t, games, total, allMode, onSynced, onDone } = options;
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, failed: 0, total: 0 });
  const [gameStatuses, setGameStatuses] = useState<Record<string, GameSyncStatus>>({});
  const [gameErrors, setGameErrors] = useState<Record<string, string>>({});
  const abortControllerRef = useRef<AbortController | null>(null);
  useLoopStop(syncing);

  // Leaving the page cancels the request in flight and the remaining chunks.
  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const handleSync = useCallback(async () => {
    if (!allMode && (!games || games.length === 0)) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const totalEstimate = allMode ? total : (games?.length ?? 0);
    const tally = { success: 0, failed: 0 };

    setSyncing(true);
    setProgress({ done: 0, failed: 0, total: totalEstimate });
    setGameStatuses(
      allMode ? {} : Object.fromEntries((games ?? []).map((g) => [g.id, "pending" as const]))
    );
    setGameErrors({});
    toast({ title: t("syncStarted", { count: totalEstimate }) });

    const onEvent = (event: SseEvent) => {
      const gameId = event.gameId as string;
      if (event.type === "syncing") {
        setGameStatuses((prev) => ({ ...prev, [gameId]: "syncing" }));
      } else if (event.type === "success" || event.type === "error") {
        const ok = event.type === "success";
        if (ok) tally.success++;
        else tally.failed++;
        setGameStatuses((prev) => ({ ...prev, [gameId]: ok ? "success" : "error" }));
        if (ok) onSynced();
        else setGameErrors((prev) => ({ ...prev, [gameId]: String(event.error ?? "Unknown") }));
        setProgress({ done: tally.success, failed: tally.failed, total: totalEstimate });
      }
    };

    try {
      let cursor: string | null = null;
      do {
        const body = allMode
          ? { all: true, field, cursor }
          : { gameIds: (games ?? []).map((g) => ({ id: g.id, igdbId: g.igdbId })), field };
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`Sync request failed: ${res.status}`);

        let nextCursor: string | null = null;
        let fatal = false;
        await readSseEvents(res, (event) => {
          if (event.type === "done") nextCursor = (event.nextCursor as string | null) ?? null;
          else if (event.type === "fatal") fatal = true;
          else onEvent(event);
        });
        if (fatal) throw new Error("Sync stopped by the server");
        cursor = allMode ? nextCursor : null;
      } while (cursor && !controller.signal.aborted);

      toast({
        title: t("syncDone", { success: tally.success, total: tally.success + tally.failed }),
        variant: tally.failed > 0 ? "destructive" : "success",
      });
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === "AbortError";
      toast({ title: t(aborted ? "syncAborted" : "syncFailed"), variant: "destructive" });
    } finally {
      onDone();
      setSyncing(false);
      abortControllerRef.current = null;
    }
  }, [allMode, games, total, t, field, endpoint, onSynced, onDone]);

  const handleAbort = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return { syncing, progress, gameStatuses, gameErrors, handleSync, handleAbort };
}
