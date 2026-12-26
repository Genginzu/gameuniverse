import "server-only";
import type { GlobalSyncDb } from "@/types/global-sync";

/** Links IGDB platforms to a game, creating missing platforms and their `en` translations. */
export async function linkPlatformsBatch(
  supabase: GlobalSyncDb,
  gameId: string,
  platforms: Array<{ id: number; name: string }>
) {
  if (platforms.length === 0) return;

  const igdbIds = platforms.map((p) => p.id);
  const { data: existing } = await supabase
    .from("platforms")
    .select("id, igdb_id")
    .in("igdb_id", igdbIds);

  const idByIgdbId = new Map<number, string>();
  for (const row of existing || []) idByIgdbId.set(row.igdb_id, row.id);

  const missing = platforms.filter((p) => !idByIgdbId.has(p.id));
  if (missing.length > 0) {
    const newRows = missing.map((p) => {
      const name = p.name || `platform-${p.id}`;
      const slug = name
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "")
        .replace(/-+/g, "-");
      return { slug, igdb_id: p.id };
    });

    const { data: created } = await supabase
      .from("platforms")
      .insert(newRows)
      .select("id, igdb_id");

    for (const row of created || []) idByIgdbId.set(row.igdb_id, row.id);

    const translations = (created || [])
      .map((row: { id: string; igdb_id: number }) => {
        const src = missing.find((p) => p.id === row.igdb_id);
        if (!src) return null;
        const name = src.name || `platform-${src.id}`;
        return { platform_id: row.id, language_code: "en", name };
      })
      .filter(Boolean);

    if (translations.length > 0) {
      await supabase.from("platform_translations").insert(translations);
    }
  }

  const rows = platforms
    .map((p) => idByIgdbId.get(p.id))
    .filter((id): id is string => Boolean(id))
    .map((platform_id) => ({ game_id: gameId, platform_id }));

  if (rows.length > 0) await supabase.from("game_platforms").insert(rows);
}
