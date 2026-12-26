import "server-only";

import type { DatabaseGameData } from "./gameDetailQuery";

interface DatabaseGameGenre {
  id?: string;
  slug?: string;
  genre_translations: Array<{ name: string; description?: string; language_code?: string }>;
}
interface DatabaseGameCompany {
  id?: string;
  name?: string;
  slug?: string;
  website_url?: string;
  company_translations?: Array<{ language_code?: string; description?: string }>;
}
interface DatabaseGameCompanyRelation {
  role: string;
  is_primary?: boolean;
  companies?: DatabaseGameCompany;
}
interface DatabaseGamePrice {
  price: number;
  currency: string;
  platform: string;
  is_available?: boolean;
  last_updated?: string;
  store_url?: string;
  stores?: { name?: string; logo_url?: string; website_url?: string };
}

/** Prefer translation matching the requested locale, fallback to first available. */
export function pickGameTranslation(game: DatabaseGameData, locale: string) {
  const translations = game.game_translations ?? [];
  return (
    translations.find((t: { language_code?: string }) => t.language_code === locale) ||
    translations[0] ||
    null
  );
}

/** Process genres — prefer locale match, fallback to first translation. */
export function mapGameGenres(game: DatabaseGameData, locale: string) {
  return (
    game.game_genres?.map((gg: { genres: DatabaseGameGenre }) => {
      const genreTranslations = gg.genres?.genre_translations ?? [];
      const gt =
        genreTranslations.find((t: { language_code?: string }) => t.language_code === locale) ||
        genreTranslations[0] ||
        null;
      return {
        id: gg.genres?.id,
        slug: gg.genres?.slug,
        name: gt?.name || "Unknown",
        description: gt?.description,
      };
    }) || []
  );
}

/** Process companies — resolve description from company_translations by locale. */
export function mapGameCompanies(game: DatabaseGameData, locale: string) {
  const resolveCompanyDescription = (company: DatabaseGameCompany | undefined): string | null => {
    if (!company) return null;
    const translations = company.company_translations ?? [];
    const localeTranslation = translations.find(
      (t: { language_code?: string }) => t.language_code === locale
    );
    const fallbackTranslation = translations[0];
    return localeTranslation?.description ?? fallbackTranslation?.description ?? null;
  };

  const mapCompany = (gc: DatabaseGameCompanyRelation) => ({
    id: gc.companies?.id,
    name: gc.companies?.name,
    slug: gc.companies?.slug,
    description: resolveCompanyDescription(gc.companies),
    websiteUrl: gc.companies?.website_url,
    isPrimary: gc.is_primary || false,
  });

  const companies = {
    developers:
      game.game_companies
        ?.filter((gc: DatabaseGameCompanyRelation) => gc.role === "developer")
        .map(mapCompany) || [],
    publishers:
      game.game_companies
        ?.filter((gc: DatabaseGameCompanyRelation) => gc.role === "publisher")
        .map(mapCompany) || [],
  };

  // Get primary developer and publisher for backward compatibility
  const primaryDeveloper =
    companies.developers.find((dev: { isPrimary: boolean }) => dev.isPrimary) ||
    companies.developers[0];
  const primaryPublisher =
    companies.publishers.find((pub: { isPrimary: boolean }) => pub.isPrimary) ||
    companies.publishers[0];

  return { companies, primaryDeveloper, primaryPublisher };
}

/** Process pricing. */
export function mapGamePricing(game: DatabaseGameData) {
  return (
    game.game_prices
      ?.filter((gp: DatabaseGamePrice) => gp.is_available)
      .map((price: DatabaseGamePrice) => ({
        price: price.price,
        currency: price.currency,
        platform: price.platform,
        lastUpdated: price.last_updated || "",
        storeUrl: price.store_url,
        store: {
          name: price.stores?.name,
          logoUrl: price.stores?.logo_url,
          websiteUrl: price.stores?.website_url,
        },
      })) || []
  );
}
