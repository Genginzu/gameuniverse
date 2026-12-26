/** Genres with their game counts (`GET /api/genres`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchGameFilterCounts } from "@/lib/services/gameFilterCounts";

interface GenreRow {
  id: string;
  slug: string;
  created_at: string | null;
  genre_translations?: Array<{ name: string; description?: string | null }>;
}

export type GenreListingResult =
  | { status: "ok"; body: Record<string, unknown> }
  | { status: "error"; error: unknown };

export async function listGenres(
  supabase: SupabaseClient<Database>,
  locale: string
): Promise<GenreListingResult> {
  const { data: genres, error } = await supabase
    .from("genres")
    .select("id, slug, created_at, genre_translations!inner(name, description)")
    .eq("genre_translations.language_code", locale);

  if (error) {
    logger.error("Error fetching genres", { error });
    return { status: "error", error };
  }
  if (!genres || genres.length === 0) {
    return { status: "ok", body: { genres: [], locale, message: "No genres found" } };
  }

  const counts = await fetchGameFilterCounts(supabase);
  const items = (genres as GenreRow[]).map((genre) => {
    const translation = genre.genre_translations?.[0];
    return {
      id: genre.id,
      slug: genre.slug,
      name: translation?.name || "Unknown",
      description: translation?.description,
      gameCount: counts.genre.get(genre.id) ?? 0,
      createdAt: genre.created_at,
    };
  });
  items.sort((a, b) => a.name.localeCompare(b.name));

  return { status: "ok", body: { genres: items, locale } };
}
