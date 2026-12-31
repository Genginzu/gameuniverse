import { IGDBGame } from "@/types/igdb";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";
import { groupLanguageSupports } from "./languageSupports";

/**
 * Creates language support entries for a game.
 */
export async function createLanguages(gameId: string, igdbGame: IGDBGame): Promise<void> {
  if (!igdbGame.language_supports || igdbGame.language_supports.length === 0) {
    return;
  }

  const supabase = await getSupabaseAdmin();

  const langs = groupLanguageSupports(igdbGame);

  if (langs.length > 0) {
    const supportedRows = langs.map((l) => ({
      code: l.code,
      name: l.name,
      native_name: l.nativeName,
    }));

    const { error: upsertErr } = await supabase
      .from("supported_languages")
      .upsert(supportedRows, { onConflict: "code", ignoreDuplicates: true });
    if (upsertErr) {
      logger.warn("Failed to upsert supported_languages", { error: upsertErr });
    }

    const codes = langs.map((l) => l.code);
    const { data: supportedLangs } = await supabase
      .from("supported_languages")
      .select("code, name")
      .in("code", codes);

    const nameMap = new Map((supportedLangs ?? []).map((sl) => [sl.code, sl.name]));

    const languageEntries = langs.map((lang) => ({
      game_id: gameId,
      language_code: lang.code,
      language_name: nameMap.get(lang.code) ?? lang.name,
      has_audio: lang.hasAudio,
      has_subtitles: lang.hasSubtitles,
      has_interface: lang.hasInterface,
    }));

    const { error } = await supabase.from("game_languages").insert(languageEntries);
    if (error) {
      logger.error("Failed to insert game languages", { gameId, error });
    }
  }
}

/**
 * Updates language support entries for an existing game.
 */
export async function updateLanguages(gameId: string, igdbGame: IGDBGame): Promise<void> {
  // IGDB listing no language keeps the local ones.
  if (!igdbGame.language_supports || igdbGame.language_supports.length === 0) return;
  const supabase = await getSupabaseAdmin();

  await supabase.from("game_languages").delete().eq("game_id", gameId);
  await createLanguages(gameId, igdbGame);
}
