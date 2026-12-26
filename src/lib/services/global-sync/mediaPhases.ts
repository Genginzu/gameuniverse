/**
 * Global sync phases that replace a game's media rows from one IGDB batch call:
 * artworks, screenshots, videos and versions (`/api/admin/global-sync/*`).
 */
import "server-only";
import { IGDBService } from "@/lib/services/igdbService";
import {
  markPhaseSynced,
  runGlobalSyncPhase,
  successResults,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
  type GlobalSyncPhaseFlag,
} from "@/lib/services/global-sync/phaseBatch";

const BATCH_SIZE = 200;

type MediaTable = "game_artwork" | "game_screenshots" | "game_videos" | "game_versions";

async function replaceMediaRows(
  supabase: GlobalSyncClient,
  table: MediaTable,
  flag: GlobalSyncPhaseFlag,
  entries: GlobalSyncPhaseEntry[],
  rows: Array<Record<string, unknown>>
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  await db
    .from(table)
    .delete()
    .in(
      "game_id",
      entries.map((entry) => entry.matched_game_id)
    );
  if (rows.length > 0) await db.from(table).insert(rows);
  await markPhaseSynced(
    supabase,
    flag,
    entries.map((entry) => entry.id)
  );
  return successResults(entries);
}

export function syncArtworksBatch(supabase: GlobalSyncClient) {
  const flag = "is_artworks_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for artworks sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const igdbMap = await IGDBService.getArtworksBatch(entries.map((e) => e.igdb_id));
    const rows = entries.flatMap((entry) =>
      (igdbMap.get(entry.igdb_id) ?? []).map((artwork, index) => ({
        game_id: entry.matched_game_id,
        url: IGDBService.buildImageUrl(artwork.image_id, "1080p"),
        artwork_type: "promotional",
        display_order: index,
        is_featured: index === 0,
      }))
    );
    return replaceMediaRows(supabase, "game_artwork", flag, entries, rows);
  });
}

export function syncScreenshotsBatch(supabase: GlobalSyncClient) {
  const flag = "is_screenshots_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for screenshots sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const igdbMap = await IGDBService.getScreenshotsBatch(entries.map((e) => e.igdb_id));
    const rows = entries.flatMap((entry) =>
      (igdbMap.get(entry.igdb_id) ?? []).map((screenshot, index) => ({
        game_id: entry.matched_game_id,
        url: IGDBService.buildImageUrl(screenshot.image_id, "1080p"),
        display_order: index,
        is_featured: index === 0,
      }))
    );
    return replaceMediaRows(supabase, "game_screenshots", flag, entries, rows);
  });
}

export function syncVideosBatch(supabase: GlobalSyncClient) {
  const flag = "is_videos_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for videos sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const igdbMap = await IGDBService.getVideosBatch(entries.map((e) => e.igdb_id));
    const rows = entries.flatMap((entry) =>
      (igdbMap.get(entry.igdb_id) ?? [])
        .filter((video) => video.video_id)
        .map((video, index) => ({
          game_id: entry.matched_game_id,
          url: `https://www.youtube.com/watch?v=${video.video_id}`,
          thumbnail_url: `https://img.youtube.com/vi/${video.video_id}/hqdefault.jpg`,
          title: video.name || "Trailer",
          video_type: "trailer",
          display_order: index,
          is_featured: index === 0,
        }))
    );
    return replaceMediaRows(supabase, "game_videos", flag, entries, rows);
  });
}

export function syncVersionsBatch(supabase: GlobalSyncClient) {
  const flag = "is_versions_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for versions sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const versionsMap = await IGDBService.getVersionsBatch(entries.map((e) => e.igdb_id));
    const rows = entries.flatMap((entry) =>
      (versionsMap.get(entry.igdb_id) ?? []).map((version, index) => ({
        game_id: entry.matched_game_id,
        igdb_id: version.id,
        version_title: version.version_title || version.name,
        description: version.summary || null,
        cover_image_url: version.cover?.image_id
          ? IGDBService.buildImageUrl(version.cover.image_id, "cover_big")
          : null,
        display_order: index,
      }))
    );
    return replaceMediaRows(supabase, "game_versions", flag, entries, rows);
  });
}
