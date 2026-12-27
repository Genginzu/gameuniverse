/** Paginated `igdb_global_sync` entries of the admin global sync page. */
import "server-only";
import { logger } from "@/lib/logger";
import type { GlobalSyncClient, GlobalSyncPhaseFlag } from "@/lib/services/global-sync/phaseBatch";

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
  // "estimated": exact under PostgREST's max-rows, planner estimate above (no full COUNT(*)).
  let query = supabase
    .from("igdb_global_sync")
    .select("id, igdb_id, name, cover_image_id, matched_game_id, created_at", {
      count: "estimated",
    });

  if (search) query = query.ilike("name", `%${search}%`);

  const pendingFlag = PENDING_PHASE_FILTERS.get(filter);
  if (filter === "matched") {
    query = query.not("matched_game_id", "is", null);
  } else if (filter === "unmatched") {
    query = query.is("matched_game_id", null);
  } else if (filter === "unsynced") {
    query = query.eq("is_synced", false);
  } else if (filter === "synced") {
    query = query.eq("is_synced", true);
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
