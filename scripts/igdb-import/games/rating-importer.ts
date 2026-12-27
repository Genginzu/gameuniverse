/** Age ratings of a newly imported game: rating system → rating → game_ratings link. */

import { createScriptClient } from "../shared/supabase-client";
import { IGDB_RATING_CATEGORIES, IGDB_ALL_RATINGS, type IGDBGame } from "../../../src/types/igdb";

type ScriptClient = ReturnType<typeof createScriptClient>;

interface ResolvedRating {
  systemCode: string;
  ratingCode: string;
  displayName: string;
  minimumAge: number | null;
}

function log(verbose: boolean, ...args: unknown[]) {
  if (verbose) console.log(...args);
}

/** Maps IGDB organization/category enums to our codes; null for unknown organizations. */
function resolveRating(
  organization: number,
  ratingCategory: number,
  verbose: boolean
): ResolvedRating | null {
  const systemCode = IGDB_RATING_CATEGORIES[organization];
  if (!systemCode) {
    log(verbose, `[Importer] Unknown rating organization: ${organization}`);
    return null;
  }

  const ratingInfo = IGDB_ALL_RATINGS[ratingCategory];
  if (ratingInfo) {
    return {
      systemCode,
      ratingCode: ratingInfo.code,
      displayName: ratingInfo.name,
      minimumAge: ratingInfo.age,
    };
  }

  log(verbose, `[Importer] Unknown rating_category: ${ratingCategory} for ${systemCode}`);
  return {
    systemCode,
    ratingCode: String(ratingCategory),
    displayName: `${systemCode} ${ratingCategory}`,
    minimumAge: null,
  };
}

async function findOrCreateRatingSystem(
  supabase: ScriptClient,
  systemCode: string,
  verbose: boolean
): Promise<string | null> {
  const { data: existing } = await supabase
    .from("rating_systems")
    .select("id")
    .eq("code", systemCode)
    .single();
  if (existing) return existing.id;

  const { data: created, error } = await supabase
    .from("rating_systems")
    .insert({ code: systemCode, name: systemCode })
    .select("id")
    .single();

  if (error || !created) {
    log(verbose, `[Importer] Failed to create rating system ${systemCode}:`, error);
    return null;
  }
  return created.id;
}

async function findOrCreateRating(
  supabase: ScriptClient,
  ratingSystemId: string,
  rating: ResolvedRating,
  verbose: boolean
): Promise<string | null> {
  const { data: existing } = await supabase
    .from("ratings")
    .select("id")
    .eq("rating_system_id", ratingSystemId)
    .eq("code", rating.ratingCode)
    .single();
  if (existing) return existing.id;

  const { data: created, error } = await supabase
    .from("ratings")
    .insert({
      rating_system_id: ratingSystemId,
      code: rating.ratingCode,
      display_name: rating.displayName,
      minimum_age: rating.minimumAge,
      icon_url: null,
    })
    .select("id")
    .single();

  if (error || !created) {
    log(verbose, `[Importer] Failed to create rating ${rating.ratingCode}:`, error);
    return null;
  }
  return created.id;
}

/**
 * Uses the age ratings embedded in the game payload (no extra IGDB call).
 * The first rating is the primary one.
 */
export async function createAgeRatings(
  gameId: string,
  igdbGame: IGDBGame,
  verbose: boolean
): Promise<void> {
  log(verbose, `[Importer] Age ratings from game data:`, JSON.stringify(igdbGame.age_ratings));

  if (!igdbGame.age_ratings || igdbGame.age_ratings.length === 0) {
    log(verbose, `[Importer] No age ratings in game data`);
    return;
  }

  const supabase = createScriptClient();

  for (const [index, ageRating] of igdbGame.age_ratings.entries()) {
    const { organization, rating_category: ratingCategory } = ageRating;
    log(
      verbose,
      `[Importer] Processing age rating - org: ${organization}, category: ${ratingCategory}`
    );

    if (organization === undefined || ratingCategory === undefined) {
      log(verbose, `[Importer] Skipping age rating - missing org or category`);
      continue;
    }

    const rating = resolveRating(organization, ratingCategory, verbose);
    if (!rating) continue;

    log(verbose, `[Importer] Creating rating: ${rating.displayName} (${rating.systemCode})`);

    const ratingSystemId = await findOrCreateRatingSystem(supabase, rating.systemCode, verbose);
    if (!ratingSystemId) continue;

    const ratingId = await findOrCreateRating(supabase, ratingSystemId, rating, verbose);
    if (!ratingId) continue;

    const { error: linkError } = await supabase.from("game_ratings").insert({
      game_id: gameId,
      rating_id: ratingId,
      is_primary: index === 0,
    });

    if (linkError) {
      log(verbose, `[Importer] Failed to link game to rating:`, linkError);
    } else {
      log(verbose, `[Importer] Linked game to rating: ${rating.displayName}`);
    }
  }
}
