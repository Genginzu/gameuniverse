"use client";

import useSWR from "swr";
import { useLocale } from "next-intl";

import { fetcher } from "@/lib/swr/fetcher";
import {
  extractCompaniesFromApi,
  toFormData,
  type GameApiResponse,
} from "@/lib/utils/game-api-transform";
import { toDuplicateFormData } from "@/lib/utils/game-form-defaults";
import type { GameDuplicateOrigin, GameDuplicateSource } from "@/types/admin-games";

function localTitle(game: GameApiResponse, locale: string) {
  const translation =
    game.translations.find((tr) => tr.language_code === locale && tr.title) ??
    game.translations.find((tr) => tr.title);
  return translation?.title ?? game.slug;
}

async function loadSource(
  origin: GameDuplicateOrigin,
  locale: string
): Promise<GameDuplicateSource> {
  if (origin.kind === "igdb") {
    const prefill = await fetcher<GameDuplicateSource>(
      `/api/admin/games/igdb-prefill/${origin.id}`
    );
    return { ...prefill, formData: toDuplicateFormData(prefill.formData) };
  }
  const game = await fetcher<GameApiResponse>(`/api/admin/games/${origin.id}`);
  return {
    formData: toDuplicateFormData(toFormData(game)),
    companies: extractCompaniesFromApi(game),
    sourceTitle: localTitle(game, locale),
  };
}

/** Form data of the game being duplicated; `origin` null = plain creation. */
export function useGameDuplicateSource(origin: GameDuplicateOrigin | null) {
  const locale = useLocale();
  const key = origin ? ["game-duplicate-source", origin.kind, String(origin.id), locale] : null;
  const { data, error, isLoading } = useSWR(key, () => loadSource(origin!, locale), {
    revalidateOnFocus: false,
    revalidateIfStale: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });

  return { source: data, loading: isLoading, failed: !!error };
}
