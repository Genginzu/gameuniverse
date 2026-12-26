/** One admin genre by slug (`/api/admin/genres/[slug]`): read, translations update, delete. */
import "server-only";
import { logger } from "@/lib/logger";
import {
  errorFailure,
  notFoundFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";
import type { GenreTranslationData } from "@/lib/validations/admin-genre-form";
import type { AdminGenre } from "@/types/admin-genres";

const GENRE_NOT_FOUND = "Genre not found";
const DETAIL_COLUMNS = "id, slug, genre_translations(genre_id, language_code, name, description)";

interface GenreDetailRow {
  id: string;
  slug: string;
  genre_translations: { language_code: string; name: string; description: string | null }[];
}

export type DeleteGenreOutcome = { status: "deleted" } | { status: "in_use"; usageCount: number };

function toAdminGenre(row: GenreDetailRow, gameCount: number | null): AdminGenre {
  return {
    id: row.id,
    slug: row.slug,
    gameCount: gameCount || 0,
    translations: (row.genre_translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
      description: t.description || "",
    })),
  };
}

function countGenreGames(supabase: AdminGamesClient, genreId: string) {
  return supabase
    .from("game_genres")
    .select("game_id", { count: "exact", head: true })
    .eq("genre_id", genreId);
}

export async function getAdminGenre(
  supabase: AdminGamesClient,
  slug: string
): Promise<AdminGameResult<AdminGenre>> {
  const { data: genre, error } = await supabase
    .from("genres")
    .select(DETAIL_COLUMNS)
    .eq("slug", slug)
    .single();
  if (error || !genre) return notFoundFailure(GENRE_NOT_FOUND);

  const { count, error: countError } = await countGenreGames(supabase, genre.id);
  if (countError) logger.error("Error counting genre games", { error: countError });

  return succeed(toAdminGenre(genre as GenreDetailRow, count));
}

export async function updateAdminGenreTranslations(
  supabase: AdminGamesClient,
  slug: string,
  translations: GenreTranslationData[]
): Promise<AdminGameResult<AdminGenre>> {
  const { data: existing, error: checkError } = await supabase
    .from("genres")
    .select("id")
    .eq("slug", slug)
    .single();
  if (checkError || !existing) return notFoundFailure(GENRE_NOT_FOUND);

  const { error: upsertError } = await supabase.from("genre_translations").upsert(
    translations.map((t) => ({
      genre_id: existing.id,
      language_code: t.language_code,
      name: t.name,
      description: t.description || null,
    })),
    { onConflict: "genre_id,language_code" }
  );
  if (upsertError) {
    logger.error("Error upserting genre translations", { error: upsertError });
    return errorFailure("Failed to update genre translations");
  }

  const { data: updated, error: fetchError } = await supabase
    .from("genres")
    .select(DETAIL_COLUMNS)
    .eq("slug", slug)
    .single();
  if (fetchError || !updated) return errorFailure("Failed to fetch updated genre");

  const { count } = await countGenreGames(supabase, existing.id);
  return succeed(toAdminGenre(updated as GenreDetailRow, count));
}

/** Refuses a genre used by games unless `force`, which first removes its game links. */
export async function deleteAdminGenre(
  supabase: AdminGamesClient,
  slug: string,
  force: boolean
): Promise<AdminGameResult<DeleteGenreOutcome>> {
  const { data: existing, error: checkError } = await supabase
    .from("genres")
    .select("id, slug")
    .eq("slug", slug)
    .single();
  if (checkError || !existing) return notFoundFailure(GENRE_NOT_FOUND);

  const { count, error: usageError } = await countGenreGames(supabase, existing.id);
  if (usageError) {
    logger.error("Error checking genre usage", { error: usageError });
    return errorFailure("Failed to check genre usage");
  }

  const gameCount = count || 0;
  if (gameCount > 0 && !force) return succeed({ status: "in_use", usageCount: gameCount });

  if (gameCount > 0) {
    const { error: cleanupError } = await supabase
      .from("game_genres")
      .delete()
      .eq("genre_id", existing.id);
    if (cleanupError) {
      logger.error("Error cleaning up game_genres", { error: cleanupError });
      return errorFailure("Failed to remove genre references from games");
    }
  }

  const { error: translationDeleteError } = await supabase
    .from("genre_translations")
    .delete()
    .eq("genre_id", existing.id);
  if (translationDeleteError) {
    logger.error("Error deleting genre translations", { error: translationDeleteError });
    return errorFailure("Failed to delete genre translations");
  }

  const { error: deleteError } = await supabase.from("genres").delete().eq("id", existing.id);
  if (deleteError) {
    logger.error("Error deleting genre", { error: deleteError });
    return errorFailure("Failed to delete genre");
  }

  return succeed({ status: "deleted" });
}
