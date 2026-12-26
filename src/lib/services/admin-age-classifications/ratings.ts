/** Admin CRUD of the ratings of a rating system (`/api/admin/age-classifications/[id]/ratings`). */

import "server-only";

import { logger } from "@/lib/logger";
import type { RatingFormData } from "@/lib/validations/admin-rating-form";

import { type AgeClassificationClient as Client, type Failed, failed } from "./result";

const RATING_COLUMNS =
  "id, rating_system_id, code, display_name, minimum_age, color_hex, icon_url, sort_order";
const RATING_WITH_TRANSLATIONS = `${RATING_COLUMNS}, rating_translations(rating_id, language_code, description)`;

interface RatingRow {
  id: string;
  rating_system_id: string | null;
  code: string;
  display_name: string;
  minimum_age: number | null;
  color_hex: string | null;
  icon_url: string | null;
  sort_order: number | null;
  rating_translations: { rating_id: string; language_code: string; description: string }[];
}

type RatingTranslations = RatingFormData["translations"];

const mapTranslations = (translations: RatingTranslations | RatingRow["rating_translations"]) =>
  translations.map((t) => ({ language_code: t.language_code, description: t.description }));

function toAdminRating(row: RatingRow, gameCount: number) {
  return {
    id: row.id,
    rating_system_id: row.rating_system_id,
    code: row.code,
    display_name: row.display_name,
    minimum_age: row.minimum_age,
    color_hex: row.color_hex,
    icon_url: row.icon_url,
    sort_order: row.sort_order,
    translations: mapTranslations(row.rating_translations || []),
    gameCount,
  };
}

export type AdminRating = ReturnType<typeof toAdminRating>;

function toRow(form: RatingFormData) {
  return {
    code: form.code,
    display_name: form.display_name,
    minimum_age: form.minimum_age,
    color_hex: form.color_hex || null,
    icon_url: form.icon_url || null,
    sort_order: form.sort_order,
  };
}

// rating_translations is not yet in the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const translationsTable = (supabase: Client) => (supabase as any).from("rating_translations");

const translationRows = (ratingId: string, translations: RatingTranslations) =>
  mapTranslations(translations).map((t) => ({ rating_id: ratingId, ...t }));

async function countGamesByRating(supabase: Client, ratingIds: string[]) {
  const counts: Record<string, number> = {};
  if (ratingIds.length === 0) return counts;
  const { data } = await supabase
    .from("game_ratings")
    .select("rating_id")
    .in("rating_id", ratingIds);
  for (const row of data || []) {
    if (row.rating_id) counts[row.rating_id] = (counts[row.rating_id] || 0) + 1;
  }
  return counts;
}

export async function countRatingGames(supabase: Client, ratingId: string): Promise<number> {
  const { count } = await supabase
    .from("game_ratings")
    .select("id", { count: "exact", head: true })
    .eq("rating_id", ratingId);
  return count || 0;
}

export async function listAdminRatings(
  supabase: Client,
  systemId: string,
  search: string
): Promise<{ status: "ok"; ratings: AdminRating[] } | Failed> {
  const { data, error } = await supabase
    .from("ratings")
    .select(RATING_WITH_TRANSLATIONS)
    .eq("rating_system_id", systemId);
  if (error) {
    logger.error("Error fetching ratings", { error });
    return failed("Failed to fetch ratings");
  }

  const rows = (data || []) as unknown as RatingRow[];
  const term = search.trim().toLowerCase();
  const filtered = term
    ? rows.filter(
        (r) => r.code.toLowerCase().includes(term) || r.display_name.toLowerCase().includes(term)
      )
    : rows;
  filtered.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const gameCounts = await countGamesByRating(
    supabase,
    filtered.map((r) => r.id)
  );
  return { status: "ok", ratings: filtered.map((r) => toAdminRating(r, gameCounts[r.id] || 0)) };
}

async function ratingCodeTaken(
  supabase: Client,
  systemId: string,
  code: string,
  exceptId?: string
) {
  let query = supabase
    .from("ratings")
    .select("id")
    .eq("rating_system_id", systemId)
    .eq("code", code);
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query.maybeSingle();
  return Boolean(data);
}

/** Creates the rating, then its translations; the rating is rolled back if they fail. */
export async function createAdminRating(
  supabase: Client,
  systemId: string,
  form: RatingFormData
): Promise<{ status: "ok"; rating: AdminRating } | { status: "conflict" } | Failed> {
  if (await ratingCodeTaken(supabase, systemId, form.code)) return { status: "conflict" };

  const { data: rating, error: createError } = await supabase
    .from("ratings")
    .insert({ rating_system_id: systemId, ...toRow(form) })
    .select(RATING_COLUMNS)
    .single();
  if (createError || !rating) {
    logger.error("Error creating rating", { error: createError });
    return failed("Failed to create rating");
  }

  if (form.translations.length > 0) {
    const { error: translationError } = await translationsTable(supabase).insert(
      translationRows(rating.id, form.translations)
    );
    if (translationError) {
      logger.error("Error creating rating translations", { error: translationError });
      await supabase.from("ratings").delete().eq("id", rating.id);
      return failed("Failed to create rating translations");
    }
  }

  return {
    status: "ok",
    rating: { ...rating, translations: mapTranslations(form.translations), gameCount: 0 },
  };
}

export async function getAdminRating(supabase: Client, ratingId: string) {
  const { data, error } = await supabase
    .from("ratings")
    .select(RATING_WITH_TRANSLATIONS)
    .eq("id", ratingId)
    .single();
  if (error || !data) return null;
  const gameCount = await countRatingGames(supabase, ratingId);
  return toAdminRating(data as unknown as RatingRow, gameCount);
}

async function findRating(supabase: Client, ratingId: string) {
  const { data, error } = await supabase
    .from("ratings")
    .select("id, rating_system_id")
    .eq("id", ratingId)
    .single();
  return error || !data ? null : data;
}

export async function ratingExists(supabase: Client, ratingId: string): Promise<boolean> {
  return (await findRating(supabase, ratingId)) !== null;
}

async function replaceTranslations(
  supabase: Client,
  ratingId: string,
  translations: RatingTranslations
): Promise<Failed | null> {
  const { error: deleteError } = await translationsTable(supabase)
    .delete()
    .eq("rating_id", ratingId);
  if (deleteError) {
    logger.error("Error deleting rating translations", { error: deleteError });
    return failed("Failed to update rating translations");
  }
  if (translations.length === 0) return null;

  const { error: insertError } = await translationsTable(supabase).insert(
    translationRows(ratingId, translations)
  );
  if (insertError) {
    logger.error("Error inserting rating translations", { error: insertError });
    return failed("Failed to update rating translations");
  }
  return null;
}

/** Updates the rating fields, then replaces its translations. */
export async function updateAdminRating(
  supabase: Client,
  systemId: string,
  ratingId: string,
  form: RatingFormData
): Promise<
  { status: "ok"; rating: AdminRating } | { status: "not_found" } | { status: "conflict" } | Failed
> {
  const existing = await findRating(supabase, ratingId);
  if (!existing) return { status: "not_found" };
  if (await ratingCodeTaken(supabase, systemId, form.code, ratingId)) return { status: "conflict" };

  const values = toRow(form);
  const { error: updateError } = await supabase.from("ratings").update(values).eq("id", ratingId);
  if (updateError) {
    logger.error("Error updating rating", { error: updateError });
    return failed("Failed to update rating");
  }

  const translationFailure = await replaceTranslations(supabase, ratingId, form.translations);
  if (translationFailure) return translationFailure;

  const gameCount = await countRatingGames(supabase, ratingId);
  return {
    status: "ok",
    rating: {
      id: ratingId,
      rating_system_id: existing.rating_system_id,
      ...values,
      translations: mapTranslations(form.translations),
      gameCount,
    },
  };
}

/** Translations are deleted by cascade. */
export async function deleteAdminRating(
  supabase: Client,
  ratingId: string
): Promise<Failed | null> {
  const { error } = await supabase.from("ratings").delete().eq("id", ratingId);
  if (!error) return null;
  logger.error("Error deleting rating", { error });
  return failed("Failed to delete rating");
}
