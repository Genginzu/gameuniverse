/**
 * IGDB locales whose regional variant is a distinct localization for players.
 * Every other locale keeps its base code (en-GB and en-US -> en, es-MX -> es).
 * Mirrored in supabase/functions/_shared/game-import/languageCode.ts (Deno).
 */
const REGIONAL_LANGUAGE_CODES: Record<string, string> = {
  "zh-cn": "zh-Hans",
  "zh-tw": "zh-Hant",
  "pt-br": "pt-BR",
};

/** Maps an IGDB locale (zh-TW, pt-PT, fr-FR) to its supported_languages code. */
export function languageCodeFromLocale(locale: string): string {
  const normalized = locale.trim().toLowerCase();
  return REGIONAL_LANGUAGE_CODES[normalized] ?? normalized.split("-")[0];
}
