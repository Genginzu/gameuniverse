/** Title autocomplete of the admin pickers (`/api/admin/games/search`). */
import "server-only";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

export interface AdminGameSearchHit {
  id: string;
  slug: string;
  title: string;
  coverImage: string | null;
}

function titlesByGame(
  matches: Array<{ game_id: string | null; title: string; language_code: string | null }>,
  locale: string
) {
  const byGame = new Map<string, { title: string; langCode: string }>();
  for (const match of matches) {
    if (!match.game_id) continue;
    const existing = byGame.get(match.game_id);
    if (!existing || match.language_code === locale) {
      byGame.set(match.game_id, { title: match.title, langCode: match.language_code ?? "" });
    }
  }
  return byGame;
}

function sortByPrefixThenTitle(hits: AdminGameSearchHit[], query: string) {
  const lowerQuery = query.toLowerCase();
  hits.sort((a, b) => {
    const aStarts = a.title.toLowerCase().startsWith(lowerQuery) ? 0 : 1;
    const bStarts = b.title.toLowerCase().startsWith(lowerQuery) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
    return a.title.localeCompare(b.title);
  });
}

export async function searchAdminGames(
  supabase: AdminGamesClient,
  input: { query: string; locale: string; limit: number }
): Promise<AdminGameSearchHit[]> {
  const { query, locale, limit } = input;
  const { data: matches } = await supabase
    .from("game_translations")
    .select("game_id, title, language_code")
    .ilike("title", `%${query}%`)
    .limit(limit * 4);

  if (!matches || matches.length === 0) return [];

  const byGame = titlesByGame(matches, locale);
  const { data: games } = await supabase
    .from("games")
    .select("id, slug, cover_image_url")
    .in("id", [...byGame.keys()]);

  const hits = (games ?? []).map((game) => ({
    id: game.id,
    slug: game.slug,
    title: byGame.get(game.id)?.title ?? game.slug,
    coverImage: game.cover_image_url,
  }));
  sortByPrefixThenTitle(hits, query);
  return hits.slice(0, limit);
}
