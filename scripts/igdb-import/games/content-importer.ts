/** Translation, media, videos and languages of a newly imported game. */

import { createScriptClient } from "../shared/supabase-client";
import { IGDBService } from "../../../src/lib/services/igdbService";
import type { IGDBGame } from "../../../src/types/igdb";
import { transformIgdbVideos } from "./video-transform";
import { languageCodeFromLocale } from "../../../src/lib/utils/languageCode";

interface GameLanguage {
  name: string;
  nativeName: string;
  code: string;
  hasAudio: boolean;
  hasSubtitles: boolean;
  hasInterface: boolean;
}

/** EN translation only: IGDB data is English. */
export async function createTranslations(gameId: string, igdbGame: IGDBGame): Promise<void> {
  const description = igdbGame.summary || null;
  const storyline = igdbGame.storyline || null;
  await createScriptClient()
    .from("game_translations")
    .insert([
      { game_id: gameId, language_code: "en", title: igdbGame.name, description, storyline },
    ]);
}

/** Screenshots and artworks in IGDB order; the first of each is featured. */
export async function createMedia(gameId: string, igdbGame: IGDBGame): Promise<void> {
  const supabase = createScriptClient();

  if (igdbGame.screenshots && igdbGame.screenshots.length > 0) {
    const screenshots = igdbGame.screenshots.map((ss, index) => ({
      game_id: gameId,
      url: IGDBService.buildImageUrl(ss.image_id, "1080p"),
      display_order: index,
      is_featured: index === 0,
    }));
    await supabase.from("game_screenshots").insert(screenshots);
  }

  if (igdbGame.artworks && igdbGame.artworks.length > 0) {
    const artworks = igdbGame.artworks.map((art, index) => ({
      game_id: gameId,
      url: IGDBService.buildImageUrl(art.image_id, "1080p"),
      artwork_type: "promotional",
      display_order: index,
      is_featured: index === 0,
    }));
    await supabase.from("game_artwork").insert(artworks);
  }
}

export async function createVideos(
  gameId: string,
  igdbGame: IGDBGame,
  verbose: boolean
): Promise<void> {
  if (!igdbGame.videos || igdbGame.videos.length === 0) return;

  try {
    const videoRows = transformIgdbVideos(igdbGame.videos, gameId);
    const { error } = await createScriptClient().from("game_videos").insert(videoRows);

    if (error) {
      console.error(`[Importer] Failed to insert videos:`, error.message);
      return;
    }

    if (verbose) {
      console.log(`[Importer] Imported ${videoRows.length} videos`);
    }
  } catch (error) {
    console.error(
      `[Importer] Error importing videos:`,
      error instanceof Error ? error.message : error
    );
  }
}

/** One entry per language code (see languageCodeFromLocale), merging the support types. */
function collectGameLanguages(
  languageSupports: NonNullable<IGDBGame["language_supports"]>
): GameLanguage[] {
  const byCode = new Map<string, GameLanguage>();

  for (const ls of languageSupports) {
    if (!ls.language?.locale) continue;

    const code = languageCodeFromLocale(ls.language.locale);
    const language = byCode.get(code) ?? {
      name: ls.language.name || ls.language.native_name || code,
      nativeName: ls.language.native_name || ls.language.name || code,
      code,
      hasAudio: false,
      hasSubtitles: false,
      hasInterface: false,
    };

    const supportType = ls.language_support_type?.name?.toLowerCase() || "";
    if (supportType.includes("audio")) language.hasAudio = true;
    else if (supportType.includes("subtitle")) language.hasSubtitles = true;
    else if (supportType.includes("interface")) language.hasInterface = true;

    byCode.set(code, language);
  }

  return [...byCode.values()];
}

/**
 * Registers missing languages in supported_languages, then links them to the
 * game using their canonical names.
 */
export async function createLanguages(gameId: string, igdbGame: IGDBGame): Promise<void> {
  if (!igdbGame.language_supports || igdbGame.language_supports.length === 0) return;

  const langs = collectGameLanguages(igdbGame.language_supports);
  if (langs.length === 0) return;

  const supabase = createScriptClient();

  const { error: upsertErr } = await supabase.from("supported_languages").upsert(
    langs.map((l) => ({ code: l.code, name: l.name, native_name: l.nativeName })),
    { onConflict: "code", ignoreDuplicates: true }
  );
  if (upsertErr) {
    console.warn("[game-importer] Failed to upsert supported_languages:", upsertErr);
  }

  const { data: supportedLangs } = await supabase
    .from("supported_languages")
    .select("code, name")
    .in(
      "code",
      langs.map((l) => l.code)
    );

  const canonicalName = new Map((supportedLangs ?? []).map((sl) => [sl.code, sl.name]));

  await supabase.from("game_languages").insert(
    langs.map((lang) => ({
      game_id: gameId,
      language_code: lang.code,
      language_name: canonicalName.get(lang.code) ?? lang.name,
      has_audio: lang.hasAudio,
      has_subtitles: lang.hasSubtitles,
      has_interface: lang.hasInterface,
    }))
  );
}
