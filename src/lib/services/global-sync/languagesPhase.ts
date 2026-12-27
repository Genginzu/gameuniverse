/**
 * Global sync phase replacing `game_languages` from IGDB language supports and
 * registering every new language in `supported_languages`.
 */
import "server-only";
import type { TablesInsert } from "@/lib/database.types";
import { IGDBService } from "@/lib/services/igdbService";
import {
  markPhaseSynced,
  runGlobalSyncPhase,
  successResults,
  type GlobalSyncClient,
} from "@/lib/services/global-sync/phaseBatch";

const BATCH_SIZE = 200;

type LanguageBatch = Awaited<ReturnType<typeof IGDBService.getLanguagesBatch>>;
type LanguageSupports = NonNullable<
  NonNullable<ReturnType<LanguageBatch["get"]>>["language_supports"]
>;

interface LanguageSupport {
  name: string;
  nativeName: string;
  hasAudio: boolean;
  hasSubtitles: boolean;
  hasInterface: boolean;
}

function aggregateSupports(supports: LanguageSupports) {
  const languageMap = new Map<string, LanguageSupport>();
  for (const ls of supports) {
    if (!ls.language?.locale) continue;
    const langCode = ls.language.locale.split("-")[0].toLowerCase();
    const existing = languageMap.get(langCode) || {
      name: ls.language.name || langCode,
      nativeName: ls.language.native_name || langCode,
      hasAudio: false,
      hasSubtitles: false,
      hasInterface: false,
    };

    const supportType = ls.language_support_type?.name?.toLowerCase() || "";
    if (supportType.includes("audio")) existing.hasAudio = true;
    else if (supportType.includes("subtitle")) existing.hasSubtitles = true;
    else if (supportType.includes("interface")) existing.hasInterface = true;

    languageMap.set(langCode, existing);
  }
  return languageMap;
}

export function syncLanguagesBatch(supabase: GlobalSyncClient) {
  const flag = "is_languages_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for languages sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const igdbMap = await IGDBService.getLanguagesBatch(entries.map((e) => e.igdb_id));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any)
      .from("game_languages")
      .delete()
      .in(
        "game_id",
        entries.map((e) => e.matched_game_id)
      );

    const supportedLangsMap = new Map<string, { name: string; native_name: string }>();
    const gameLanguageRows: TablesInsert<"game_languages">[] = [];
    for (const entry of entries) {
      const supports = igdbMap.get(entry.igdb_id)?.language_supports;
      if (!supports?.length) continue;
      for (const [code, lang] of aggregateSupports(supports)) {
        supportedLangsMap.set(code, { name: lang.name, native_name: lang.nativeName });
        gameLanguageRows.push({
          game_id: entry.matched_game_id,
          language_code: code,
          language_name: lang.name,
          has_audio: lang.hasAudio,
          has_subtitles: lang.hasSubtitles,
          has_interface: lang.hasInterface,
        });
      }
    }

    if (supportedLangsMap.size > 0) {
      const supportedRows = Array.from(supportedLangsMap, ([code, v]) => ({
        code,
        name: v.name,
        native_name: v.native_name,
      }));
      await supabase
        .from("supported_languages")
        .upsert(supportedRows, { onConflict: "code", ignoreDuplicates: true });
    }
    if (gameLanguageRows.length > 0) {
      await supabase.from("game_languages").insert(gameLanguageRows);
    }

    await markPhaseSynced(
      supabase,
      flag,
      entries.map((e) => e.id)
    );
    return successResults(entries);
  });
}
