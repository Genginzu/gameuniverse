import type { GlobalSyncStepFlags } from "@/lib/utils/globalSyncSteps";

/** Row of `igdb_global_sync` picked for the lightweight import. */
export interface GlobalSyncImportEntry {
  id: number;
  igdb_id: number;
  name: string;
  cover_image_id: string | null;
}

/** Row of the admin global sync listing, with the flag of every sync step. */
export interface GlobalSyncEntry extends GlobalSyncImportEntry, GlobalSyncStepFlags {
  matched_game_id: string | null;
  created_at: string;
}

/** Outcome of importing one `igdb_global_sync` entry. */
export interface GlobalSyncImportResult {
  success: boolean;
  igdbId: number;
  name: string;
  error?: string;
}

/** Service-role client, untyped because the import touches many tables. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type GlobalSyncDb = any;

/**
 * Outcome of the metascore phase for one entry. `not_found` entries are marked
 * synced; `error` entries stay pending and are skipped for the rest of the run.
 */
export interface GlobalSyncMetascoreResult {
  success: boolean;
  igdbId: number;
  name: string;
  score: number | null;
  status: "found" | "not_found" | "error";
  error?: string;
}
