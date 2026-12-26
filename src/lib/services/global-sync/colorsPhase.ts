/**
 * Global sync phase extracting cover colors, 5 games in parallel (no IGDB
 * rate limit). A failed extraction still marks the entry to avoid retry loops.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { extractColorsFromCover } from "@/lib/utils/color-extraction";
import {
  runGlobalSyncPhase,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
} from "@/lib/services/global-sync/phaseBatch";

const IGDB_IMAGE_BASE = "https://images.igdb.com/igdb/image/upload";
const BATCH_SIZE = 5;

interface ColorResult {
  success: boolean;
  igdbId: number;
  name: string;
  hasColors: boolean;
  error?: string;
}

async function markColorsSynced(supabase: GlobalSyncClient, entryId: number) {
  await supabase.from("igdb_global_sync").update({ is_colors_synced: true }).eq("id", entryId);
}

async function extractOneColor(
  supabase: GlobalSyncClient,
  entry: GlobalSyncPhaseEntry
): Promise<ColorResult> {
  const base = { igdbId: entry.igdb_id, name: entry.name };
  try {
    if (!entry.cover_image_id) {
      await markColorsSynced(supabase, entry.id);
      return { ...base, success: true, hasColors: false };
    }

    const coverUrl = `${IGDB_IMAGE_BASE}/t_cover_big/${entry.cover_image_id}.jpg`;
    const colors = await extractColorsFromCover(coverUrl);

    if (colors) {
      await supabase
        .from("games")
        .update({
          background_color: colors.background_color,
          accent_color: colors.accent_color,
          label_color: colors.label_color,
          text_color: colors.text_color,
        })
        .eq("id", entry.matched_game_id);
    }

    await markColorsSynced(supabase, entry.id);
    return { ...base, success: true, hasColors: !!colors };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    logger.warn("Color extraction failed", { igdbId: entry.igdb_id, error: msg });
    await markColorsSynced(supabase, entry.id);
    return { ...base, success: false, hasColors: false, error: msg };
  }
}

export function syncColorsBatch(supabase: GlobalSyncClient) {
  const spec = {
    flag: "is_colors_synced",
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching games for color sync",
    columns: "id, igdb_id, name, cover_image_id, matched_game_id",
  } as const;
  return runGlobalSyncPhase(supabase, spec, (entries) =>
    Promise.all(entries.map((entry) => extractOneColor(supabase, entry)))
  );
}
