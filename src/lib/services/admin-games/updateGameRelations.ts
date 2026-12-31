import "server-only";
import { logger } from "@/lib/logger";
import { saveAdminGameMetadata } from "@/lib/services/adminGameMetadata";
import type { UpdateGameInput } from "@/lib/validations/game";
import { replaceGameRows } from "@/lib/services/admin-games/gameRows";
import { replaceAgeRatings } from "@/lib/services/admin-games/replaceAgeRatings";
import { replaceVersions } from "@/lib/services/admin-games/replaceVersions";
import { saveGameMusic } from "@/lib/services/admin-games/gameMusic";
import { withPriceTimestamps } from "@/lib/services/admin-games/priceTimestamps";
import {
  conflictFailure,
  errorFailure,
  type AdminGameFailure,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";

/** Relations whose save failure aborts the update with a 500. */
const CRITICAL_RELATIONS = [
  { key: "translations", table: "game_translations", label: "translations" },
  { key: "companies", table: "game_companies", label: "companies" },
  { key: "genres", table: "game_genres", label: "genres" },
] as const;

/** Media and pricing relations whose save failure is only logged. */
const MEDIA_RELATIONS = [
  { key: "screenshots", table: "game_screenshots", label: "screenshots" },
  { key: "artwork", table: "game_artwork", label: "artwork" },
  { key: "videos", table: "game_videos", label: "videos" },
  { key: "prices", table: "game_prices", label: "prices" },
] as const;

/** Relations saved after ratings and versions, failure only logged. */
const TRAILING_RELATIONS = [
  { key: "languages", table: "game_languages", label: "languages" },
  { key: "game_platforms", table: "game_platforms", label: "game platforms" },
] as const;

type RelationSpec = { key: keyof UpdateGameInput; table: string; label: string };

async function updateGameRow(
  supabase: AdminGamesClient,
  gameId: string,
  game: UpdateGameInput["game"]
): Promise<AdminGameFailure | null> {
  if (!game || Object.keys(game).length === 0) return null;

  const updatePayload = { ...game, updated_at: new Date().toISOString() };
  const { error: gameError } = await supabase.from("games").update(updatePayload).eq("id", gameId);

  if (!gameError) return null;
  if (gameError.code === "23505") return conflictFailure("Game with this slug already exists");
  logger.error("Error updating game", { error: gameError, gameId });
  return errorFailure("Failed to update game");
}

async function replaceCriticalRelations(
  supabase: AdminGamesClient,
  gameId: string,
  input: UpdateGameInput
): Promise<AdminGameFailure | null> {
  for (const { key, table, label } of CRITICAL_RELATIONS) {
    const rows = input[key];
    if (!rows) continue;
    const error = await replaceGameRows(supabase, table, gameId, rows);
    if (error) {
      logger.error(`Error updating ${label}`, { error });
      return errorFailure(`Failed to update ${label}`);
    }
  }
  return null;
}

async function replaceOptionalRelations(
  supabase: AdminGamesClient,
  gameId: string,
  input: UpdateGameInput,
  relations: readonly RelationSpec[]
) {
  for (const { key, table, label } of relations) {
    const rows = input[key] as readonly object[] | undefined;
    if (!rows) continue;
    const error = await replaceGameRows(supabase, table, gameId, rows);
    if (error) {
      logger.warn(`Error updating ${label}`, { error });
    }
  }
}

/** Applies every submitted part of a PUT payload, in the historical order. */
export async function updateGameRelations(
  supabase: AdminGamesClient,
  gameId: string,
  payload: UpdateGameInput
): Promise<AdminGameFailure | null> {
  const gameFailure = await updateGameRow(supabase, gameId, payload.game);
  if (gameFailure) return gameFailure;

  const input: UpdateGameInput = payload.prices
    ? { ...payload, prices: await withPriceTimestamps(supabase, gameId, payload.prices) }
    : payload;

  const relationFailure = await replaceCriticalRelations(supabase, gameId, input);
  if (relationFailure) return relationFailure;

  await replaceOptionalRelations(supabase, gameId, input, MEDIA_RELATIONS);
  if (input.age_ratings) await replaceAgeRatings(supabase, gameId, input.age_ratings);
  if (input.versions) await replaceVersions(supabase, gameId, input.versions);
  await replaceOptionalRelations(supabase, gameId, input, TRAILING_RELATIONS);
  await saveGameMusic(supabase, gameId, input.music);

  if (input.metadata) {
    try {
      await saveAdminGameMetadata(supabase, gameId, input.metadata);
    } catch (metadataError) {
      logger.error("Error updating game metadata", { error: metadataError, gameId });
      return errorFailure("Failed to update game metadata");
    }
  }
  return null;
}
