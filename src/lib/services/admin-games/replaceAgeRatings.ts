import "server-only";
import { logger } from "@/lib/logger";
import type { UpdateGameInput } from "@/lib/validations/game";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type AgeRatingInput = NonNullable<UpdateGameInput["age_ratings"]>[number];

function buildDescriptorRows(
  insertedRatings: Array<{ id: string; rating_id: string | null }>,
  ageRatings: AgeRatingInput[]
) {
  const descriptorRows: { game_rating_id: string; content_descriptor_id: string }[] = [];
  for (const inserted of insertedRatings) {
    const original = ageRatings.find((r) => r.rating_id === inserted.rating_id);
    if (original?.content_descriptors?.length) {
      for (const descriptorId of original.content_descriptors) {
        descriptorRows.push({
          game_rating_id: inserted.id,
          content_descriptor_id: descriptorId,
        });
      }
    }
  }
  return descriptorRows;
}

/** Replaces the age ratings of a game and their content descriptors (non-critical errors). */
export async function replaceAgeRatings(
  supabase: AdminGamesClient,
  gameId: string,
  ageRatings: AgeRatingInput[]
) {
  // Delete existing descriptors first (via cascade or manually)
  const { data: existingRatings } = await supabase
    .from("game_ratings")
    .select("id, rating_id, assigned_date")
    .eq("game_id", gameId);
  // A rating kept by the admin keeps its original assignment date.
  const assignedDates = new Map(
    (existingRatings ?? []).map((r) => [r.rating_id, r.assigned_date] as const)
  );

  if (existingRatings && existingRatings.length > 0) {
    const ratingIds = existingRatings.map((r) => r.id);
    await supabase.from("game_rating_descriptors").delete().in("game_rating_id", ratingIds);
  }

  await supabase.from("game_ratings").delete().eq("game_id", gameId);

  if (ageRatings.length === 0) return;

  const ratingsWithGameId = ageRatings.map((r) => ({
    game_id: gameId,
    rating_id: r.rating_id,
    is_primary: r.is_primary,
    ...(assignedDates.get(r.rating_id) ? { assigned_date: assignedDates.get(r.rating_id) } : {}),
  }));
  const { data: insertedRatings, error: ratingsError } = await supabase
    .from("game_ratings")
    .insert(ratingsWithGameId)
    .select("id, rating_id");

  if (ratingsError) {
    logger.warn("Error updating age ratings", { error: ratingsError });
    return;
  }
  if (!insertedRatings) return;

  const descriptorRows = buildDescriptorRows(insertedRatings, ageRatings);
  if (descriptorRows.length > 0) {
    const { error: descriptorsError } = await supabase
      .from("game_rating_descriptors")
      .insert(descriptorRows);
    if (descriptorsError) {
      logger.warn("Error updating rating descriptors", { error: descriptorsError });
    }
  }
}
