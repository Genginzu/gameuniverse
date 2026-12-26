/** Platforms with their game counts (`GET /api/platforms`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchGameFilterCounts } from "@/lib/services/gameFilterCounts";

const FALLBACK_LOCALE = "en";

interface PlatformTranslationRow {
  name: string;
  abbreviation?: string | null;
  language_code: string;
}

interface PlatformRow {
  id: string;
  slug: string;
  icon_url: string | null;
  platform_translations?: PlatformTranslationRow[];
}

/**
 * Translation in the requested locale, else English. Importers only write the
 * English row, so filtering on the locale with `!inner` dropped most platforms.
 */
function pickTranslation(platform: PlatformRow, locale: string) {
  const translations = platform.platform_translations ?? [];
  return (
    translations.find((row) => row.language_code === locale) ??
    translations.find((row) => row.language_code === FALLBACK_LOCALE)
  );
}

/** Platforms sorted by name, or null when the platforms query fails. */
export async function listPlatforms(supabase: SupabaseClient<Database>, locale: string) {
  const [{ data: platforms, error }, counts] = await Promise.all([
    supabase
      .from("platforms")
      .select("id, slug, icon_url, platform_translations(name, abbreviation, language_code)")
      .in("platform_translations.language_code", [locale, FALLBACK_LOCALE]),
    fetchGameFilterCounts(supabase),
  ]);

  if (error) {
    logger.error("Error fetching platforms", { error });
    return null;
  }

  const items = ((platforms ?? []) as PlatformRow[]).map((platform) => {
    const translation = pickTranslation(platform, locale);
    return {
      id: platform.id,
      slug: platform.slug,
      name: translation?.name || platform.slug,
      abbreviation: translation?.abbreviation || null,
      iconUrl: platform.icon_url,
      gameCount: counts.platform.get(platform.id) ?? 0,
    };
  });
  items.sort((a, b) => a.name.localeCompare(b.name));
  return items;
}
