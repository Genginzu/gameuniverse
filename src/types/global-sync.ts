/** Row of `igdb_global_sync` picked for the lightweight import. */
export interface GlobalSyncImportEntry {
  id: number;
  igdb_id: number;
  name: string;
  cover_image_id: string | null;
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
