/** Paginated `igdb_global_sync` entries of the admin global sync page. */
import "server-only";
import { logger } from "@/lib/logger";
import type { GlobalSyncClient, GlobalSyncPhaseFlag } from "@/lib/services/global-sync/phaseBatch";
import { GLOBAL_SYNC_STEPS, PENDING_STEPS_FILTER } from "@/lib/utils/globalSyncSteps";

const ENTRY_COLUMNS = [
  "id",
  "igdb_id",
  "name",
  "cover_image_id",
  "matched_game_id",
  "created_at",
  ...GLOBAL_SYNC_STEPS.map((step) => step.column),
].join(", ");

const PENDING_PHASE_FILTERS = new Map<string, GlobalSyncPhaseFlag>([
  ["to_colors", "is_colors_synced"],
  ["to_metascore", "is_metascore_synced"],
  ["to_screenshots", "is_screenshots_synced"],
  ["to_artworks", "is_artworks_synced"],
  ["to_videos", "is_videos_synced"],
  ["to_classifications", "is_classifications_synced"],
  ["to_languages", "is_languages_synced"],
  ["to_versions", "is_versions_synced"],
  ["to_playtime", "is_playtime_synced"],
  ["to_popularity", "is_popularity_synced"],
]);

/** Filters reading the metascore of the matched game (inner join on games). */
const METASCORE_FILTERS = new Set(["metascore_missing", "metascore_tbd"]);

export interface GlobalSyncEntriesQuery {
  page: number;
  limit: number;
  search: string;
  filter: string;
}

export async function listGlobalSyncEntries(
  supabase: GlobalSyncClient,
  { page, limit, search, filter }: GlobalSyncEntriesQuery
) {
  const offset = (page - 1) * limit;
  const columns = METASCORE_FILTERS.has(filter)
    ? `${ENTRY_COLUMNS}, games!inner(metascore, metascore_tbd)`
    : ENTRY_COLUMNS;
  // "estimated": exact under PostgREST's max-rows, planner estimate above (no full COUNT(*)).
  let query = supabase.from("igdb_global_sync").select(columns, { count: "estimated" });

  if (search) query = query.ilike("name", `%${search}%`);

  const pendingFlag = PENDING_PHASE_FILTERS.get(filter);
  if (filter === "done") {
    query = query.not("matched_game_id", "is", null);
    for (const step of GLOBAL_SYNC_STEPS) query = query.eq(step.column, true);
  } else if (filter === "pending") {
    // A search also reaches finished games, so the admin can still find them.
    if (!search) query = query.or(PENDING_STEPS_FILTER);
  } else if (filter === "unsynced") {
    query = query.eq("is_synced", false);
  } else if (filter === "synced") {
    query = query.eq("is_synced", true);
  } else if (filter === "metascore_missing") {
    // Looked up on Metacritic without a score, and still not filled by hand.
    query = query
      .eq("is_metascore_synced", true)
      .is("games.metascore", null)
      .eq("games.metascore_tbd", false);
  } else if (filter === "metascore_tbd") {
    query = query.eq("games.metascore_tbd", true);
  } else if (pendingFlag) {
    query = query.eq("is_synced", true).eq(pendingFlag, false).not("matched_game_id", "is", null);
  }

  const { data, count, error } = await query
    .order("igdb_id", { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    logger.error("Error fetching global sync entries", { error });
    return null;
  }

  return {
    entries: data || [],
    total: count ?? 0,
    page,
    totalPages: Math.ceil((count ?? 0) / limit),
  };
}
