"use client";

import { useCallback } from "react";
import useSWR from "swr";
import type {
  AdminGenre,
  Company,
  Rating,
  ContentDescriptor,
  AdminStore,
  AdminCurrency,
} from "@/types/admin-games";
import type { SupportedLanguage } from "@/types/admin-languages";

export interface GameFormReferenceData {
  genres: AdminGenre[];
  companies: Company[];
  ratings: Rating[];
  contentDescriptors: ContentDescriptor[];
  supportedLanguages: SupportedLanguage[];
  stores: AdminStore[];
  currencies: AdminCurrency[];
  platforms: string[];
  gamePlatforms: Array<{ id: string; slug: string; name: string }>;
}

const INCLUDE =
  "genres,companies,ratings,contentDescriptors,supportedLanguages,stores,currencies,platforms,gamePlatforms";

// Reference lists change rarely: opening several game forms in a row reuses one response.
const REFERENCE_DEDUPE_MS = 10 * 60_000;

async function fetchReferenceData(url: string): Promise<GameFormReferenceData> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load reference data");
  const json = await res.json();
  const data = json.data ?? {};
  return {
    genres: (data.genres ?? []).map((g: AdminGenre) => ({ id: g.id, slug: g.slug, name: g.name })),
    companies: (data.companies ?? []).map((c: Company) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
    })),
    ratings: data.ratings ?? [],
    contentDescriptors: data.contentDescriptors ?? [],
    supportedLanguages: data.supportedLanguages ?? [],
    stores: data.stores ?? [],
    currencies: data.currencies ?? [],
    platforms: data.platforms ?? [],
    gamePlatforms: data.gamePlatforms ?? [],
  };
}

/** Option lists of the admin game form, cached by SWR across form openings. */
export function useGameFormReferenceData(locale: string) {
  const { data, isLoading, mutate } = useSWR<GameFormReferenceData>(
    `/api/admin/reference-data?locale=${locale}&include=${INCLUDE}`,
    fetchReferenceData,
    {
      dedupingInterval: REFERENCE_DEDUPE_MS,
      revalidateOnFocus: false,
      revalidateIfStale: false,
    }
  );

  const refreshGamePlatforms = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/reference-data?locale=${locale}&include=gamePlatforms`);
      if (!res.ok) return;
      const json = await res.json();
      const gamePlatforms = json.data?.gamePlatforms ?? [];
      await mutate((prev) => (prev ? { ...prev, gamePlatforms } : prev), { revalidate: false });
    } catch {
      // Silently fail
    }
  }, [locale, mutate]);

  return { referenceData: data, loadingOptions: isLoading, refreshGamePlatforms };
}
