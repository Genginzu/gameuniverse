import { z } from "zod";

/** Matches `languages.code` (VARCHAR(2), lowercase ISO 639-1). */
export const translationLanguageCodeSchema = z
  .string()
  .min(1, "Le code de langue est requis")
  .regex(/^[a-z]{2}$/, "Le code de langue doit contenir 2 lettres minuscules");

export function hasUniqueLanguageCodes(translations: Array<{ language_code: string }>): boolean {
  const codes = translations.map((translation) => translation.language_code);
  return new Set(codes).size === codes.length;
}

export const DUPLICATE_LANGUAGE_MESSAGE = "Chaque langue ne peut apparaître qu'une seule fois";
