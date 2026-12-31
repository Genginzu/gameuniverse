/**
 * Deno port of src/lib/utils/languageCode.ts (parity checked by
 * src/lib/utils/__tests__/languageCode.test.ts).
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
