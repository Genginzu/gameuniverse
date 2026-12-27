/** Id, slug, title and cover of a set of games, for the admin pickers. */
import "server-only";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

export interface AdminGameSummary {
  id: string;
  slug: string;
  title: string;
  coverImage: string | null;
}

/** One query for every id; the title prefers `locale`, then French, then English. */
export async function loadGameSummaries(
  supabase: AdminGamesClient,
  ids: string[],
  locale = "fr"
): Promise<Map<string, AdminGameSummary>> {
  const summaries = new Map<string, AdminGameSummary>();
  if (ids.length === 0) return summaries;

  const { data: games } = await supabase
    .from("games")
    .select("id, slug, cover_image_url, game_translations(title, language_code)")
    .in("id", ids);

  for (const game of games ?? []) {
    const translations = (game.game_translations ?? []) as Array<{
      title: string;
      language_code: string;
    }>;
    const translation =
      translations.find((tr) => tr.language_code === locale) ||
      translations.find((tr) => tr.language_code === "fr") ||
      translations.find((tr) => tr.language_code === "en") ||
      translations[0];
    summaries.set(game.id, {
      id: game.id,
      slug: game.slug,
      title: translation?.title || game.slug,
      coverImage: game.cover_image_url,
    });
  }
  return summaries;
}
