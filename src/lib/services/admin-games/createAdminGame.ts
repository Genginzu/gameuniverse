import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import type { CreateGameInput } from "@/lib/validations/game";
import { insertGameRows } from "@/lib/services/admin-games/gameRows";
import { insertGameMusic } from "@/lib/services/admin-games/gameMusic";
import { replaceAgeRatings } from "@/lib/services/admin-games/replaceAgeRatings";
import { replaceVersions } from "@/lib/services/admin-games/replaceVersions";
import { saveAdminGameMetadata } from "@/lib/services/adminGameMetadata";
import {
  conflictFailure,
  errorFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";

/** Required relations: a failure throws and rolls the game back. */
const REQUIRED_RELATIONS = [
  { key: "translations", table: "game_translations", label: "translations" },
  { key: "companies", table: "game_companies", label: "company relations" },
  { key: "genres", table: "game_genres", label: "genre relations" },
] as const;

/** Optional media, pricing, language and platform data: a failure is only logged. */
const OPTIONAL_RELATIONS = [
  { key: "screenshots", table: "game_screenshots", label: "screenshots" },
  { key: "artwork", table: "game_artwork", label: "artwork" },
  { key: "videos", table: "game_videos", label: "videos" },
  { key: "prices", table: "game_prices", label: "prices" },
  { key: "languages", table: "game_languages", label: "languages" },
  { key: "game_platforms", table: "game_platforms", label: "game platforms" },
] as const;

async function insertRelatedData(
  supabase: AdminGamesClient,
  gameId: string,
  input: CreateGameInput
) {
  for (const { key, table, label } of REQUIRED_RELATIONS) {
    const error = await insertGameRows(supabase, table, gameId, input[key]);
    if (error) {
      throw new Error(`Failed to create ${label}: ${error.message}`);
    }
  }

  for (const { key, table, label } of OPTIONAL_RELATIONS) {
    const rows = input[key] as readonly object[] | undefined;
    if (!rows || rows.length === 0) continue;
    const error = await insertGameRows(supabase, table, gameId, rows);
    if (error) {
      logger.warn(`Failed to create ${label}`, { error });
    }
  }

  if (input.age_ratings?.length) await replaceAgeRatings(supabase, gameId, input.age_ratings);
  if (input.versions?.length) await replaceVersions(supabase, gameId, input.versions);
  await insertGameMusic(supabase, gameId, input.music);
  await insertMetadata(supabase, gameId, input.metadata);
}

/** IGDB metadata (themes, franchises, websites...): a failure is only logged. */
async function insertMetadata(
  supabase: AdminGamesClient,
  gameId: string,
  metadata: CreateGameInput["metadata"]
) {
  if (!metadata) return;
  try {
    await saveAdminGameMetadata(supabase, gameId, metadata);
  } catch (error) {
    logger.warn("Failed to create game metadata", { error });
  }
}

type CreatedGame = { message: string; game: { id: string; slug: string } };

/** Creates a game and its relations; deletes the game again if a required relation fails. */
export async function createAdminGame(
  input: CreateGameInput
): Promise<AdminGameResult<CreatedGame>> {
  const supabase = await createRouteHandlerClient();

  // Start transaction by creating the game first
  const { data: createdGame, error: gameError } = await supabase
    .from("games")
    .insert([input.game])
    .select("id, slug")
    .single();

  if (gameError) {
    if (gameError.code === "23505") return conflictFailure("Game with this slug already exists");
    logger.error("Error creating game", { error: gameError });

    return errorFailure("Failed to create game");
  }

  const gameId = createdGame.id;

  try {
    await insertRelatedData(supabase, gameId, input);

    return succeed({
      message: "Game created successfully",
      game: {
        id: gameId,
        slug: createdGame.slug,
      },
    });
  } catch (relatedDataError) {
    // If any related data insertion fails, clean up the game
    logger.error("Error creating related data", { error: relatedDataError });

    await supabase.from("games").delete().eq("id", gameId);

    return errorFailure("Failed to create game with related data", relatedDataError);
  }
}
