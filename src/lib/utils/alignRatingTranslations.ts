interface RatingTranslationValue {
  language_code: string;
  description: string;
}

/**
 * One entry per language, in the order of `languageCodes`: the rating form binds
 * `translations.${index}` to `languageCodes[index]`, so the order must match.
 */
export function alignRatingTranslations(
  translations: RatingTranslationValue[],
  languageCodes: readonly string[]
): RatingTranslationValue[] {
  return languageCodes.map((code) => ({
    language_code: code,
    description: translations.find((t) => t.language_code === code)?.description ?? "",
  }));
}

export function isAlignedWith(
  translations: RatingTranslationValue[],
  languageCodes: readonly string[]
): boolean {
  return (
    translations.length === languageCodes.length &&
    translations.every((t, index) => t.language_code === languageCodes[index])
  );
}
