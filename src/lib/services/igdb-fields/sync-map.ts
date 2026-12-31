import { type MetacriticLookup, lookupMetacriticScore } from "../metacriticService";
import type { SyncSupabaseClient } from "../igdb-sync";
import type { TrackableField } from "@/types/admin-games";
import type { IGDBGame } from "@/types/igdb";
import {
  syncDirectFields,
  syncTranslations,
  syncGenres,
  syncCompanies,
  syncPlatforms,
  syncScreenshots,
  syncArtworks,
  syncAgeRatings,
  syncVersions,
  syncLanguages,
  syncPlaytime,
  syncPopularity,
  syncVideos,
  syncSimilarGames,
} from "../igdb-sync-fields";
import { metadataSyncer } from "../igdbMetadata";

export type FieldSyncer =
  | {
      source: "igdb-game";
      run: (supabase: SyncSupabaseClient, gameId: string, igdbGame: IGDBGame) => Promise<void>;
    }
  | {
      source: "igdb-id";
      run: (supabase: SyncSupabaseClient, gameId: string, igdbId: number) => Promise<void>;
    };

function fromGame(
  run: (supabase: SyncSupabaseClient, gameId: string, igdbGame: IGDBGame) => Promise<void>
): FieldSyncer {
  return { source: "igdb-game", run };
}

function fromIgdbId(
  run: (supabase: SyncSupabaseClient, gameId: string, igdbId: number) => Promise<void>
): FieldSyncer {
  return { source: "igdb-id", run };
}

/**
 * Writes the Metacritic score when one is found. The lookup tells "no score"
 * (`not_found`) from "Metacritic unreachable" (`error`); null when the game has no slug.
 */
export async function applyMetacriticScore(
  supabase: SyncSupabaseClient,
  gameId: string
): Promise<MetacriticLookup | null> {
  const { data: game } = await supabase.from("games").select("slug").eq("id", gameId).single();
  if (!game?.slug) return null;
  const lookup = await lookupMetacriticScore(game.slug as string);
  if (lookup.status !== "found") return lookup;
  const { error } = await supabase
    .from("games")
    .update({ metascore: lookup.score })
    .eq("id", gameId);
  if (error) throw new Error(`Failed to sync metascore: ${error.message}`);
  return lookup;
}

export async function syncMetascoreFromMetacritic(
  supabase: SyncSupabaseClient,
  gameId: string
): Promise<void> {
  await applyMetacriticScore(supabase, gameId);
}

export const FIELD_SYNC_MAP: Readonly<Record<TrackableField, FieldSyncer>> = {
  translations: fromGame(syncTranslations),
  cover_image: fromGame((s, id, game) => syncDirectFields(s, id, game, ["cover_image"])),
  background_image: fromGame((s, id, game) => syncDirectFields(s, id, game, ["background_image"])),
  release_date: fromGame((s, id, game) => syncDirectFields(s, id, game, ["release_date"])),
  metascore: fromIgdbId((s, id) => syncMetascoreFromMetacritic(s, id)),
  genres: fromGame(syncGenres),
  companies: fromGame(syncCompanies),
  platforms: fromGame(syncPlatforms),
  screenshots: fromGame(syncScreenshots),
  artworks: fromGame(syncArtworks),
  age_ratings: fromGame(syncAgeRatings),
  versions: fromIgdbId(syncVersions),
  languages: fromGame(syncLanguages),
  playtime: fromIgdbId(syncPlaytime),
  popularity: fromIgdbId(syncPopularity),
  videos: fromGame(syncVideos),
  similar_games: fromGame(syncSimilarGames),
  themes: fromGame(metadataSyncer("themes")),
  game_modes: fromGame(metadataSyncer("game_modes")),
  player_perspectives: fromGame(metadataSyncer("player_perspectives")),
  multiplayer_modes: fromGame(metadataSyncer("multiplayer_modes")),
  franchises: fromGame(metadataSyncer("franchises")),
  keywords: fromGame(metadataSyncer("keywords")),
  game_engines: fromGame(metadataSyncer("game_engines")),
  websites: fromGame(metadataSyncer("websites")),
  igdb_rating: fromGame(metadataSyncer("igdb_rating")),
};
