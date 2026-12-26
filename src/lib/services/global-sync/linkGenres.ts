import "server-only";
import type { GlobalSyncDb } from "@/types/global-sync";

/** Links IGDB genres to a game, creating missing genres and their `en` translations. */
export async function linkGenresBatch(
  supabase: GlobalSyncDb,
  gameId: string,
  genres: Array<{ id: number; name: string; slug: string }>
) {
  if (genres.length === 0) return;

  const slugs = genres.map((g) => g.slug);
  const { data: existing } = await supabase.from("genres").select("id, slug").in("slug", slugs);

  const idBySlug = new Map<string, string>();
  for (const row of existing || []) idBySlug.set(row.slug, row.id);

  const missing = genres.filter((g) => !idBySlug.has(g.slug));
  if (missing.length > 0) {
    const { data: created } = await supabase
      .from("genres")
      .insert(missing.map((g) => ({ slug: g.slug })))
      .select("id, slug");

    for (const row of created || []) idBySlug.set(row.slug, row.id);

    const translations = (created || [])
      .map((row: { id: string; slug: string }) => {
        const src = missing.find((g) => g.slug === row.slug);
        return src ? { genre_id: row.id, language_code: "en", name: src.name } : null;
      })
      .filter(Boolean);

    if (translations.length > 0) {
      await supabase.from("genre_translations").insert(translations);
    }
  }

  const rows = genres
    .map((g) => idBySlug.get(g.slug))
    .filter((id): id is string => Boolean(id))
    .map((genre_id) => ({ game_id: gameId, genre_id }));

  if (rows.length > 0) await supabase.from("game_genres").insert(rows);
}
