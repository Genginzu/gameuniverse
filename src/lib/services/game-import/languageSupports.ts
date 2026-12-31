import type { IGDBGame } from "@/types/igdb";
import { languageCodeFromLocale } from "@/lib/utils/languageCode";

export interface GroupedLanguageSupport {
  code: string;
  name: string;
  nativeName: string;
  hasAudio: boolean;
  hasSubtitles: boolean;
  hasInterface: boolean;
}

/** One entry per language: IGDB lists audio, subtitles and interface as separate supports. */
export function groupLanguageSupports(igdbGame: IGDBGame): GroupedLanguageSupport[] {
  const languageMap = new Map<string, GroupedLanguageSupport>();

  for (const ls of igdbGame.language_supports ?? []) {
    if (!ls.language?.locale) continue;

    const code = languageCodeFromLocale(ls.language.locale);
    const existing = languageMap.get(code) ?? {
      code,
      name: ls.language.name || ls.language.native_name || code,
      nativeName: ls.language.native_name || ls.language.name || code,
      hasAudio: false,
      hasSubtitles: false,
      hasInterface: false,
    };

    const supportType = ls.language_support_type?.name?.toLowerCase() || "";
    if (supportType.includes("audio")) {
      existing.hasAudio = true;
    } else if (supportType.includes("subtitle")) {
      existing.hasSubtitles = true;
    } else if (supportType.includes("interface")) {
      existing.hasInterface = true;
    }

    languageMap.set(code, existing);
  }

  return Array.from(languageMap.values());
}
