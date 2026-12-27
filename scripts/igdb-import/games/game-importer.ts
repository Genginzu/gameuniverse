/**
 * Game importer for standalone scripts (script-compatible Supabase client).
 * Existing games are synced; new ones are created with all related data.
 */

import { createScriptClient } from "../shared/supabase-client";
import { IGDBService } from "../../../src/lib/services/igdbService";
import type { IGDBGame } from "../../../src/types/igdb";
import { isAdultIgdbGame } from "../../../src/lib/utils/igdbAdult";
import { syncAllMetadata } from "../../../src/lib/services/igdbMetadata";
import { extractColorsFromCover } from "../shared/color-extractor";
import { syncExistingGame } from "./game-sync";
import { ensurePlatforms, linkPlatforms } from "./platform-importer";
import { ensureRelatedEntities, linkCompanies, linkGenres } from "./taxonomy-importer";
import { createLanguages, createMedia, createTranslations, createVideos } from "./content-importer";
import { createAgeRatings } from "./rating-importer";
import { importDlcExtensions, importGameVersions, importSimilarGames } from "./relations-importer";
import { fetchAndSavePlaytime, fetchAndSavePopularity } from "./stats-importer";

export interface ImportResult {
  success: boolean;
  gameSlug?: string;
  /** Indicates the game was synced (updated) rather than newly imported */
  synced?: boolean;
  error?: string;
}

/** Reuses a pre-fetched IGDB game, or fetches it by id. */
async function resolveIgdbGame(
  igdbIdOrGame: number | IGDBGame,
  verbose: boolean
): Promise<IGDBGame | null> {
  if (typeof igdbIdOrGame !== "number") return igdbIdOrGame;
  if (verbose) console.log(`[Importer] Fetching game from IGDB ID: ${igdbIdOrGame}`);
  return IGDBService.getGameDetails(igdbIdOrGame);
}

/** Imports a game from IGDB into Supabase, or syncs it when it already exists. */
export async function importGameFromIGDB(
  igdbIdOrGame: number | IGDBGame,
  verbose: boolean = false,
  dryRun: boolean = false
): Promise<ImportResult> {
  try {
    const igdbGame = await resolveIgdbGame(igdbIdOrGame, verbose);
    if (!igdbGame) {
      return { success: false, error: `Game with IGDB ID ${igdbIdOrGame} not found in IGDB` };
    }

    if (verbose) {
      console.log(`[Importer] Processing game: ${igdbGame.name} (IGDB ID: ${igdbGame.id})`);
    }

    const supabase = createScriptClient();

    const { data: existingGame, error: checkError } = await supabase
      .from("games")
      .select("id, slug")
      .eq("igdb_id", igdbGame.id)
      .single();

    if (checkError && checkError.code !== "PGRST116") {
      console.error(`[Importer] Error checking existing game:`, checkError);
    }

    if (existingGame) {
      return syncExistingGame(existingGame.id, existingGame.slug, igdbGame.id, verbose);
    }

    const gameData = transformIGDBToSupabase(igdbGame);

    const [relatedEntities, colors] = await Promise.all([
      ensureRelatedEntities(igdbGame, verbose),
      gameData.cover_image_url
        ? extractColorsFromCover(gameData.cover_image_url, verbose)
        : Promise.resolve(null),
    ]);

    if (colors) {
      gameData.background_color = colors.background_color;
      gameData.accent_color = colors.accent_color;
      gameData.label_color = colors.label_color;
      gameData.text_color = colors.text_color;
    }

    const { data: newGame, error: gameError } = await supabase
      .from("games")
      .insert(gameData)
      .select("id, slug")
      .single();

    if (gameError || !newGame) {
      return {
        success: false,
        error: `Failed to create game: ${gameError?.message || "Unknown error"}`,
      };
    }

    if (verbose) console.log(`[Importer] Game created: ${newGame.slug}`);

    // Independent writes that only need the new game id
    const writeOps: Promise<unknown>[] = [
      createTranslations(newGame.id, igdbGame),
      createMedia(newGame.id, igdbGame),
      createVideos(newGame.id, igdbGame, verbose),
      createLanguages(newGame.id, igdbGame),
      createAgeRatings(newGame.id, igdbGame, verbose),
    ];

    if (relatedEntities.genreIds.length > 0) {
      writeOps.push(linkGenres(newGame.id, relatedEntities.genreIds));
    }
    if (relatedEntities.developerIds.length > 0) {
      writeOps.push(linkCompanies(newGame.id, relatedEntities.developerIds, "developer"));
    }
    if (relatedEntities.publisherIds.length > 0) {
      writeOps.push(linkCompanies(newGame.id, relatedEntities.publisherIds, "publisher"));
    }

    writeOps.push(
      ensurePlatforms(igdbGame, verbose).then((platformIds) =>
        platformIds.length > 0 ? linkPlatforms(newGame.id, platformIds) : undefined
      ),
      syncAllMetadata(supabase, newGame.id, igdbGame).catch((error) =>
        console.warn(`[Importer] IGDB metadata not saved for ${newGame.slug}:`, error)
      )
    );

    await Promise.all(writeOps);

    // Writes that need further IGDB calls
    await Promise.all([
      fetchAndSavePlaytime(newGame.id, igdbGame.id, verbose),
      fetchAndSavePopularity(newGame.id, igdbGame.id, verbose),
      importGameVersions(newGame.id, igdbGame.id, verbose, dryRun),
      importDlcExtensions(newGame.id, igdbGame, verbose, dryRun),
      importSimilarGames(newGame.id, igdbGame, verbose),
    ]);

    return { success: true, gameSlug: newGame.slug };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error during import",
    };
  }
}

function backgroundImageUrl(igdbGame: IGDBGame): string | null {
  const imageId = igdbGame.artworks?.[0]?.image_id ?? igdbGame.screenshots?.[0]?.image_id;
  return imageId ? IGDBService.buildImageUrl(imageId, "1080p") : null;
}

function transformIGDBToSupabase(igdbGame: IGDBGame) {
  return {
    slug: igdbGame.slug,
    igdb_id: igdbGame.id,
    release_date: igdbGame.first_release_date ? toDateString(igdbGame.first_release_date) : null,
    metascore: igdbGame.aggregated_rating ? Math.round(igdbGame.aggregated_rating) : null,
    cover_image_url: igdbGame.cover?.image_id
      ? IGDBService.buildImageUrl(igdbGame.cover.image_id, "cover_big")
      : null,
    background_image_url: backgroundImageUrl(igdbGame),
    background_color: null as string | null,
    accent_color: null as string | null,
    label_color: null as string | null,
    text_color: null as string | null,
    last_synced_at: new Date().toISOString(),
    playtime_hastily: null,
    playtime_normally: null,
    playtime_completely: null,
    playtime_updated_at: null,
    is_adult: isAdultIgdbGame(igdbGame.themes),
  };
}

/** Unix timestamp (seconds) to YYYY-MM-DD; null on invalid dates. */
function toDateString(timestamp: number): string | null {
  const date = new Date(timestamp * 1000);
  return isNaN(date.getTime()) ? null : date.toISOString().split("T")[0];
}
