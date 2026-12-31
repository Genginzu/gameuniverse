/**
 * Fonctions de synchronisation par champ IGDB → Supabase.
 * Chaque fonction gère la mise à jour d'une catégorie de données spécifique.
 */

import { IGDBService } from "./igdbService";
import type { IGDBGame } from "@/types/igdb";
import { companyTypeFromRoles } from "@/lib/utils/companyType";
import type { SyncSupabaseClient } from "./igdb-sync";

// ---------------------------------------------------------------------------
// Helper pour contourner le typage SyncSupabaseClient sur les deletes.
// Le vrai client Supabase chaîne .delete().eq() comme un builder,
// mais l'interface minimale ne le modélise pas correctement.
// ---------------------------------------------------------------------------

/** Supprime toutes les lignes d'une table pour un game_id donné */
export async function deleteByGameId(
  supabase: SyncSupabaseClient,
  table: string,
  gameId: string
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from(table).delete().eq("game_id", gameId);
  if (error) throw new Error(`Failed to delete from ${table}: ${error.message}`);
}
// Transformation IGDB → Supabase (logique partagée avec game-importer)
// ---------------------------------------------------------------------------

/** Transforme les données de base d'un jeu IGDB en colonnes Supabase */
export function transformIGDBGameData(igdbGame: IGDBGame) {
  const coverUrl = igdbGame.cover?.image_id
    ? IGDBService.buildImageUrl(igdbGame.cover.image_id, "cover_big")
    : null;

  let backgroundUrl: string | null = null;
  if (igdbGame.artworks && igdbGame.artworks.length > 0) {
    backgroundUrl = IGDBService.buildImageUrl(igdbGame.artworks[0].image_id, "1080p");
  } else if (igdbGame.screenshots && igdbGame.screenshots.length > 0) {
    backgroundUrl = IGDBService.buildImageUrl(igdbGame.screenshots[0].image_id, "1080p");
  }

  const releaseDate = igdbGame.first_release_date
    ? new Date(igdbGame.first_release_date * 1000).toISOString().split("T")[0]
    : null;

  const metascore = igdbGame.aggregated_rating ? Math.round(igdbGame.aggregated_rating) : null;

  return { coverUrl, backgroundUrl, releaseDate, metascore };
}

// ---------------------------------------------------------------------------
// Helpers de synchronisation par champ
// ---------------------------------------------------------------------------

import type { TrackableField } from "@/types/admin-games";

/** Met à jour les colonnes directes du jeu (cover, background, release_date, metascore) */
export async function syncDirectFields(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame,
  fields: TrackableField[]
): Promise<void> {
  const { coverUrl, backgroundUrl, releaseDate, metascore } = transformIGDBGameData(igdbGame);
  const updates: Record<string, unknown> = {};

  // A value IGDB does not have never wipes the local one.
  if (fields.includes("cover_image") && coverUrl) updates.cover_image_url = coverUrl;
  if (fields.includes("background_image") && backgroundUrl) {
    updates.background_image_url = backgroundUrl;
  }
  if (fields.includes("release_date") && releaseDate) updates.release_date = releaseDate;
  if (fields.includes("metascore") && metascore !== null) updates.metascore = metascore;

  if (Object.keys(updates).length > 0) {
    const { error } = await supabase.from("games").update(updates).eq("id", gameId);
    if (error) throw new Error(`Failed to update game fields: ${error.message}`);
  }
}

/** Synchronise les traductions (titre/description en anglais depuis IGDB) */
export async function syncTranslations(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  // Texts IGDB does not have are left out of the upsert, so local ones are kept.
  const texts = Object.fromEntries(
    Object.entries({ description: igdbGame.summary, storyline: igdbGame.storyline }).filter(
      ([, text]) => Boolean(text)
    )
  );
  const { error } = await supabase
    .from("game_translations")
    .upsert(
      { game_id: gameId, language_code: "en", title: igdbGame.name, ...texts },
      { onConflict: "game_id,language_code" }
    );
  if (error) throw new Error(`Failed to sync translations: ${error.message}`);
}

/** Synchronise les genres — crée les genres manquants dans la DB locale */
export async function syncGenres(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  if (!igdbGame.genres || igdbGame.genres.length === 0) return;
  await deleteByGameId(supabase, "game_genres", gameId);

  for (const igdbGenre of igdbGame.genres) {
    const { data: existing } = await supabase
      .from("genres")
      .select("id")
      .eq("slug", igdbGenre.slug)
      .single();

    let genreId: string;

    if (existing?.id) {
      genreId = existing.id as string;
    } else {
      const { data: newGenre } = await supabase
        .from("genres")
        .insert({ slug: igdbGenre.slug })
        .select("id")
        .single();
      if (!newGenre?.id) continue;
      genreId = newGenre.id as string;

      await supabase
        .from("genre_translations")
        .insert({ genre_id: genreId, language_code: "en", name: igdbGenre.name })
        .select("id")
        .single();
    }

    // game_genres est une table de liaison sans colonne id — insert simple via as any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any).from("game_genres").insert({ game_id: gameId, genre_id: genreId });
  }
}

/** Synchronise les companies — crée les companies manquantes dans la DB locale */
export async function syncCompanies(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  // Supprimer les companies existantes du jeu
  if (!igdbGame.involved_companies || igdbGame.involved_companies.length === 0) return;
  await deleteByGameId(supabase, "game_companies", gameId);

  // Same rule as the import: the first developer and the first publisher are primary.
  const primaryTaken = { developer: false, publisher: false };
  const isPrimary = (role: "developer" | "publisher") => {
    const primary = !primaryTaken[role];
    primaryTaken[role] = true;
    return primary;
  };

  for (const ic of igdbGame.involved_companies) {
    // Chercher la company par slug dans la DB locale
    const { data: existing } = await supabase
      .from("companies")
      .select("id")
      .eq("slug", ic.company.slug)
      .single();

    let companyId: string;

    if (existing?.id) {
      companyId = existing.id as string;
    } else {
      // Créer la company si elle n'existe pas localement
      const { data: newCompany } = await supabase
        .from("companies")
        .insert({
          name: ic.company.name,
          slug: ic.company.slug,
          company_type: companyTypeFromRoles(ic),
        })
        .select("id")
        .single();
      // companies.name is unique: an IGDB homonym with another slug reuses the existing row.
      const homonym = newCompany?.id
        ? null
        : await supabase.from("companies").select("id").eq("name", ic.company.name).single();
      const resolvedId = newCompany?.id ?? homonym?.data?.id;
      if (!resolvedId) continue;
      companyId = resolvedId as string;
    }

    if (ic.developer) {
      await supabase
        .from("game_companies")
        .insert({
          game_id: gameId,
          company_id: companyId,
          role: "developer",
          is_primary: isPrimary("developer"),
        })
        .select("id")
        .single();
    }
    if (ic.publisher) {
      await supabase
        .from("game_companies")
        .insert({
          game_id: gameId,
          company_id: companyId,
          role: "publisher",
          is_primary: isPrimary("publisher"),
        })
        .select("id")
        .single();
    }
  }
}

/** Synchronise les plateformes — crée les plateformes manquantes dans la DB locale */
export async function syncPlatforms(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  if (!igdbGame.platforms || igdbGame.platforms.length === 0) return;
  await deleteByGameId(supabase, "game_platforms", gameId);

  for (const igdbPlatform of igdbGame.platforms) {
    const name = igdbPlatform.name || `platform-${igdbPlatform.id}`;
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    // Check if platform exists by igdb_id
    const { data: existing } = await supabase
      .from("platforms")
      .select("id")
      .eq("igdb_id", igdbPlatform.id)
      .single();

    let platformId: string;

    if (existing?.id) {
      platformId = existing.id as string;
    } else {
      const { data: newPlatform } = await supabase
        .from("platforms")
        .insert({ slug, igdb_id: igdbPlatform.id })
        .select("id")
        .single();
      if (!newPlatform?.id) continue;
      platformId = newPlatform.id as string;

      await supabase
        .from("platform_translations")
        .insert({ platform_id: platformId, language_code: "en", name })
        .select("id")
        .single();
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any)
      .from("game_platforms")
      .insert({ game_id: gameId, platform_id: platformId });
  }
}

/** Synchronise les screenshots */
export async function syncScreenshots(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  if (!igdbGame.screenshots || igdbGame.screenshots.length === 0) return;
  await deleteByGameId(supabase, "game_screenshots", gameId);

  for (let i = 0; i < igdbGame.screenshots.length; i++) {
    await supabase
      .from("game_screenshots")
      .insert({
        game_id: gameId,
        url: IGDBService.buildImageUrl(igdbGame.screenshots[i].image_id, "1080p"),
        display_order: i,
        is_featured: i === 0,
      })
      .select("id")
      .single();
  }
}

/** Synchronise les artworks */
export async function syncArtworks(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  if (!igdbGame.artworks || igdbGame.artworks.length === 0) return;
  await deleteByGameId(supabase, "game_artwork", gameId);

  for (let i = 0; i < igdbGame.artworks.length; i++) {
    await supabase
      .from("game_artwork")
      .insert({
        game_id: gameId,
        url: IGDBService.buildImageUrl(igdbGame.artworks[i].image_id, "1080p"),
        artwork_type: "promotional",
        display_order: i,
        is_featured: i === 0,
      })
      .select("id")
      .single();
  }
}

// Les fonctions syncAgeRatings, syncVersions, syncLanguages, syncPlaytime
// sont dans igdb-sync-fields-extended.ts pour respecter la limite de 300 lignes.
export {
  syncAgeRatings,
  syncVersions,
  syncLanguages,
  syncPlaytime,
  syncPopularity,
  syncVideos,
  syncSimilarGames,
} from "./igdb-sync-fields-extended";
