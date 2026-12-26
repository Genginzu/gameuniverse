/** Saves the caller's playtime of a game in `user_library` (`POST /api/games/[slug]/playtime`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import type { PlayerPlaytimeInput } from "@/lib/validations/player-playtime";

import { parsePlaytime } from "./gamePlaytimeStats";

type Client = SupabaseClient<Database>;

export type PlaytimeSaveResult = "saved" | "update_failed" | "insert_failed" | "unavailable";

function submittedFields(input: PlayerPlaytimeInput) {
  const fields: Record<string, number | null> = {};
  if (input.playTimeHastily !== undefined) fields.play_time_hastily = input.playTimeHastily ?? null;
  if (input.playTimeNormally !== undefined)
    fields.play_time_normally = input.playTimeNormally ?? null;
  if (input.playTimeCompletely !== undefined)
    fields.play_time_completely = input.playTimeCompletely ?? null;
  return fields;
}

export async function savePlaytime(
  supabase: Client,
  userId: string,
  gameId: string,
  input: PlayerPlaytimeInput
): Promise<PlaytimeSaveResult> {
  const updateFields = submittedFields(input);

  const { data: existing } = await supabase
    .from("user_library")
    .select("id, play_time_hastily, play_time_normally, play_time_completely")
    .eq("user_id", userId)
    .eq("game_id", gameId)
    .single();

  const merged = [
    input.playTimeCompletely ?? (existing ? parsePlaytime(existing.play_time_completely) : null),
    input.playTimeNormally ?? (existing ? parsePlaytime(existing.play_time_normally) : null),
    input.playTimeHastily ?? (existing ? parsePlaytime(existing.play_time_hastily) : null),
  ];

  // play_time_hours (INTEGER) mirrors the highest value, rounded: the three fields keep 1 decimal.
  updateFields.play_time_hours = Math.round(Math.max(...merged.map((v) => v ?? 0))) || null;

  if (existing) {
    const { error } = await supabase
      .from("user_library")
      .update(updateFields as Record<string, never>)
      .eq("user_id", userId)
      .eq("game_id", gameId);
    if (!error) return "saved";
    logger.error("Failed to update playtime", { error });
    return "update_failed";
  }

  const { error } = await supabase.from("user_library").insert({
    user_id: userId,
    game_id: gameId,
    status: "playing",
    ...updateFields,
  });
  if (!error) return "saved";
  if (error.code === "PGRST205") return "unavailable";
  logger.error("Failed to insert playtime", { error });
  return "insert_failed";
}
