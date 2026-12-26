import "server-only";
import { logger } from "@/lib/logger";
import type { UpdateGameInput } from "@/lib/validations/game";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type VersionInput = NonNullable<UpdateGameInput["versions"]>[number];
type VersionTranslationInput = NonNullable<VersionInput["translations"]>;

async function insertVersionTranslations(
  supabase: AdminGamesClient,
  versionId: string,
  versionTranslations: VersionTranslationInput
) {
  const translationRows = versionTranslations
    .filter((t) => t.title || t.description)
    .map((t) => ({
      game_version_id: versionId,
      language_code: t.language_code,
      title: t.title || "",
      description: t.description || null,
    }));

  if (translationRows.length === 0) return;

  const { error: trError } = await (
    supabase.from("game_version_translations") as ReturnType<typeof supabase.from>
  ).insert(translationRows);

  if (trError) {
    logger.warn("Error inserting version translations", { error: trError });
  }
}

/** Replaces the versions of a game and their translations (non-critical errors). */
export async function replaceVersions(
  supabase: AdminGamesClient,
  gameId: string,
  versions: VersionInput[]
) {
  // Delete existing version translations first (cascade will handle it via FK)
  await (supabase.from("game_versions") as ReturnType<typeof supabase.from>)
    .delete()
    .eq("game_id", gameId);

  for (const v of versions) {
    const { translations: versionTranslations, ...versionData } = v;
    const { data: inserted, error: versionError } = await (
      supabase.from("game_versions") as ReturnType<typeof supabase.from>
    )
      .insert({
        ...versionData,
        game_id: gameId,
        igdb_id: 0,
      })
      .select("id")
      .single();

    if (versionError || !inserted) {
      logger.warn("Error inserting version", { error: versionError });
      continue;
    }

    // Insert translations for this version
    if (versionTranslations && versionTranslations.length > 0) {
      await insertVersionTranslations(
        supabase,
        (inserted as { id: string }).id,
        versionTranslations
      );
    }
  }
}
