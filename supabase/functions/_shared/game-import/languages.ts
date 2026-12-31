/**
 * Language support entries for games.
 * Deno port of src/lib/services/game-import/languages.ts.
 */

import { getSupabaseAdmin } from "../supabase-admin.ts";
import { logger } from "../logger.ts";
import type { IGDBGame } from "../igdb-types.ts";
import { languageCodeFromLocale } from "./languageCode.ts";

export async function createLanguages(gameId: string, igdbGame: IGDBGame): Promise<void> {
  if (!igdbGame.language_supports || igdbGame.language_supports.length === 0) return;

  const supabase = getSupabaseAdmin();

  // Group language supports by language code (consolidate audio/subs/interface)
  const languageMap = new Map<
    string,
    {
      name: string;
      nativeName: string;
      code: string;
      hasAudio: boolean;
      hasSubtitles: boolean;
      hasInterface: boolean;
    }
  >();

  for (const ls of igdbGame.language_supports) {
    if (!ls.language?.locale) continue;
    const langCode = languageCodeFromLocale(ls.language.locale);
    const langName = ls.language.name || ls.language.native_name || langCode;
    const langNativeName = ls.language.native_name || ls.language.name || langCode;

    const existing = languageMap.get(langCode) ?? {
      name: langName,
      nativeName: langNativeName,
      code: langCode,
      hasAudio: false,
      hasSubtitles: false,
      hasInterface: false,
    };

    const supportType = ls.language_support_type?.name?.toLowerCase() ?? "";
    if (supportType.includes("audio")) existing.hasAudio = true;
    else if (supportType.includes("subtitle")) existing.hasSubtitles = true;
    else if (supportType.includes("interface")) existing.hasInterface = true;

    languageMap.set(langCode, existing);
  }

  const langs = Array.from(languageMap.values());
  if (langs.length === 0) return;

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

  const nameMap = new Map(
    (supportedLangs ?? []).map((sl: { code: string; name: string }) => [sl.code, sl.name])
  );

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

export async function updateLanguages(gameId: string, igdbGame: IGDBGame): Promise<void> {
  // IGDB listing no language keeps the local ones.
  if (!igdbGame.language_supports || igdbGame.language_supports.length === 0) return;
  const supabase = getSupabaseAdmin();
  await supabase.from("game_languages").delete().eq("game_id", gameId);
  await createLanguages(gameId, igdbGame);
}
