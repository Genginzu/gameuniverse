import "server-only";
import { IGDBService } from "@/lib/services/igdbService";
import { logger } from "@/lib/logger";
import { linkGenresBatch } from "@/lib/services/global-sync/linkGenres";
import { linkCompaniesBatch } from "@/lib/services/global-sync/linkCompanies";
import { linkPlatformsBatch } from "@/lib/services/global-sync/linkPlatforms";
import type {
  GlobalSyncDb,
  GlobalSyncImportEntry,
  GlobalSyncImportResult,
} from "@/types/global-sync";

async function markSynced(supabase: GlobalSyncDb, syncId: number, gameId: string) {
  await supabase
    .from("igdb_global_sync")
    .update({ is_synced: true, matched_game_id: gameId })
    .eq("id", syncId);
}

async function upsertTranslation(
  supabase: GlobalSyncDb,
  gameId: string,
  title: string,
  description: string | null
) {
  await supabase
    .from("game_translations")
    .upsert(
      { game_id: gameId, language_code: "en", title, description },
      { onConflict: "game_id,language_code" }
    );
}

/**
 * IGDB slug, or `<slug>-<igdbId>` when another local game already owns it
 * (a game created by hand, or an IGDB slug reassigned since an older import).
 */
async function resolveFreeSlug(supabase: GlobalSyncDb, slug: string, igdbId: number) {
  const { data: owner } = await supabase
    .from("games")
    .select("igdb_id")
    .eq("slug", slug)
    .maybeSingle();
  return owner && owner.igdb_id !== igdbId ? `${slug}-${igdbId}` : slug;
}

/** Imports one `igdb_global_sync` entry as a game; never throws. */
export async function syncOneGame(
  supabase: GlobalSyncDb,
  entry: GlobalSyncImportEntry
): Promise<GlobalSyncImportResult> {
  const base = { igdbId: entry.igdb_id, name: entry.name };
  try {
    // Skip if already in our DB
    const { data: existing } = await supabase
      .from("games")
      .select("id")
      .eq("igdb_id", entry.igdb_id)
      .single();

    if (existing) {
      await markSynced(supabase, entry.id, existing.id);
      return { ...base, success: true };
    }

    // Single IGDB call — gets everything
    const igdb = await IGDBService.getGameDetails(entry.igdb_id);
    if (!igdb) {
      // Game was deleted/merged on IGDB — remove from sync table
      logger.warn("Game not found on IGDB, removing from global sync", {
        igdbId: entry.igdb_id,
        name: entry.name,
      });
      await supabase.from("igdb_global_sync").delete().eq("id", entry.id);
      return { ...base, success: false, error: "Not found on IGDB (removed)" };
    }

    // Build cover/background URLs
    const coverUrl = igdb.cover?.image_id
      ? IGDBService.buildImageUrl(igdb.cover.image_id, "cover_big")
      : null;
    let bgUrl: string | null = null;
    if (igdb.artworks?.[0]?.image_id) {
      bgUrl = IGDBService.buildImageUrl(igdb.artworks[0].image_id, "1080p");
    } else if (igdb.screenshots?.[0]?.image_id) {
      bgUrl = IGDBService.buildImageUrl(igdb.screenshots[0].image_id, "1080p");
    }

    const releaseDate = igdb.first_release_date
      ? new Date(igdb.first_release_date * 1000).toISOString().split("T")[0]
      : null;
    const metascore = null; // Fetched separately from Metacritic via metascore sync

    // Upsert game (handles retries and slug conflicts)
    const { data: newGame, error: insertErr } = await supabase
      .from("games")
      .upsert(
        {
          slug: await resolveFreeSlug(supabase, igdb.slug, igdb.id),
          igdb_id: igdb.id,
          release_date: releaseDate,
          metascore,
          cover_image_url: coverUrl,
          background_image_url: bgUrl,
          last_synced_at: new Date().toISOString(),
        },
        { onConflict: "igdb_id" }
      )
      .select("id")
      .single();

    if (insertErr || !newGame) {
      return { ...base, success: false, error: insertErr?.message ?? "Insert failed" };
    }

    const gameId = newGame.id as string;

    // All DB writes in parallel — no dependencies between them
    await Promise.all([
      upsertTranslation(supabase, gameId, igdb.name, igdb.summary || null),
      linkGenresBatch(supabase, gameId, igdb.genres || []),
      linkCompaniesBatch(supabase, gameId, igdb.involved_companies || []),
      linkPlatformsBatch(supabase, gameId, igdb.platforms || []),
    ]);

    await markSynced(supabase, entry.id, gameId);
    return { ...base, success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    logger.warn("Global sync failed", { igdbId: entry.igdb_id, error: msg });
    return { ...base, success: false, error: msg };
  }
}
