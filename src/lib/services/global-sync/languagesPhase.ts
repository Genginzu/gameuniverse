/**
 * Global sync phase replacing `game_languages` from IGDB language supports and
 * registering every new language in `supported_languages`. Grouping and codes
 * come from the import (`groupLanguageSupports`); a game IGDB lists no language
 * for keeps its local languages.
 */
import "server-only";
import type { TablesInsert } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { IGDBService } from "@/lib/services/igdbService";
import {
  groupLanguageSupports,
  type GroupedLanguageSupport,
} from "@/lib/services/game-import/languageSupports";
import {
  markPhaseSynced,
  runGlobalSyncPhase,
  successResults,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
} from "@/lib/services/global-sync/phaseBatch";

const BATCH_SIZE = 200;

interface GameLanguages {
  gameId: string;
  languages: GroupedLanguageSupport[];
}

async function fetchGameLanguages(entries: GlobalSyncPhaseEntry[]): Promise<GameLanguages[]> {
  const igdbMap = await IGDBService.getLanguagesBatch(entries.map((e) => e.igdb_id));
  return entries.flatMap((entry) => {
    const igdbGame = igdbMap.get(entry.igdb_id);
    const languages = igdbGame ? groupLanguageSupports(igdbGame) : [];
    return languages.length > 0 ? [{ gameId: entry.matched_game_id, languages }] : [];
  });
}

/** Registers unknown languages, then returns the canonical name of every code. */
async function canonicalNames(supabase: GlobalSyncClient, games: GameLanguages[]) {
  const byCode = new Map<string, GroupedLanguageSupport>();
  for (const lang of games.flatMap((g) => g.languages)) byCode.set(lang.code, lang);

  const { error: upsertError } = await supabase.from("supported_languages").upsert(
    Array.from(byCode.values(), (l) => ({ code: l.code, name: l.name, native_name: l.nativeName })),
    { onConflict: "code", ignoreDuplicates: true }
  );
  if (upsertError) logger.warn("Failed to upsert supported_languages", { error: upsertError });

  const { data } = await supabase
    .from("supported_languages")
    .select("code, name")
    .in("code", [...byCode.keys()]);
  return new Map((data ?? []).map((row) => [row.code, row.name]));
}

async function replaceGameLanguages(supabase: GlobalSyncClient, games: GameLanguages[]) {
  if (games.length === 0) return true;
  const names = await canonicalNames(supabase, games);
  const rows: TablesInsert<"game_languages">[] = games.flatMap(({ gameId, languages }) =>
    languages.map((lang) => ({
      game_id: gameId,
      language_code: lang.code,
      language_name: names.get(lang.code) ?? lang.name,
      has_audio: lang.hasAudio,
      has_subtitles: lang.hasSubtitles,
      has_interface: lang.hasInterface,
    }))
  );

  const gameIds = games.map((g) => g.gameId);
  const { error: deleteError } = await supabase
    .from("game_languages")
    .delete()
    .in("game_id", gameIds);
  if (deleteError) {
    logger.error("Failed to clear game languages", { error: deleteError });
    return false;
  }
  const { error: insertError } = await supabase.from("game_languages").insert(rows);
  if (insertError) {
    logger.error("Failed to insert game languages", { error: insertError });
    return false;
  }
  return true;
}

export function syncLanguagesBatch(supabase: GlobalSyncClient) {
  const flag = "is_languages_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for languages sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const games = await fetchGameLanguages(entries);
    // Unmarked entries would come back in the next batch forever: stop the run instead.
    if (!(await replaceGameLanguages(supabase, games))) {
      throw new Error("Failed to replace game languages");
    }
    await markPhaseSynced(
      supabase,
      flag,
      entries.map((e) => e.id)
    );
    return successResults(entries);
  });
}
