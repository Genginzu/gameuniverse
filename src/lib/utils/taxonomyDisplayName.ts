interface TranslatedTaxonomy {
  slug: string;
  translations: { language_code: string; name: string }[];
}

/** Name in `locale`, else the first non-empty translation, else the slug. */
export function taxonomyDisplayName(item: TranslatedTaxonomy, locale: string): string {
  return (
    item.translations.find((t) => t.language_code === locale)?.name ||
    item.translations.find((t) => t.name)?.name ||
    item.slug
  );
}
