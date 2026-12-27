"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale } from "next-intl";
import { adminGameFormSchema, type AdminGameFormData } from "@/lib/validations/admin-game-form";
import { buildGamePayload } from "./useGameFormSubmit";
import { METADATA_DEFAULTS } from "@/lib/utils/game-api-transform";
import { submitAdminEntity } from "@/lib/admin-resource/defineAdminForm";
import { useGameFormReferenceData } from "@/hooks/useGameFormReferenceData";
import type {
  AdminGenre,
  Company,
  Rating,
  ContentDescriptor,
  AdminStore,
  AdminCurrency,
} from "@/types/admin-games";
import type { SupportedLanguage } from "@/types/admin-languages";

// Stable empty list: a fresh [] per render would re-trigger effects depending on the options.
const EMPTY: never[] = [];

export interface UseGameFormReturn {
  form: UseFormReturn<AdminGameFormData>;
  genres: AdminGenre[];
  companies: Company[];
  ratings: Rating[];
  contentDescriptors: ContentDescriptor[];
  supportedLanguages: SupportedLanguage[];
  stores: AdminStore[];
  currencies: AdminCurrency[];
  platforms: string[];
  gamePlatforms: Array<{ id: string; slug: string; name: string }>;
  loadingOptions: boolean;
  submitGame: (data: AdminGameFormData) => Promise<void>;
  isSubmitting: boolean;
  submitError: string | null;
  refreshGamePlatforms: () => Promise<void>;
}

const DEFAULT_TRANSLATIONS = (locale: string): AdminGameFormData["translations"] => [
  { language_code: locale === "en" ? "en" : "fr", title: "", description: "" },
];

export function useGameForm(
  mode: "create" | "edit",
  initialData?: AdminGameFormData,
  gameId?: string
): UseGameFormReturn {
  const locale = useLocale();
  const { referenceData, loadingOptions, refreshGamePlatforms } = useGameFormReferenceData(locale);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<AdminGameFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(adminGameFormSchema) as any,
    defaultValues: initialData ?? {
      slug: "",
      translations: DEFAULT_TRANSLATIONS(locale),
      cover_image_url: "",
      background_image_url: "",
      background_color: "",
      accent_color: "",
      label_color: "",
      text_color: "",
      release_date: "",
      metascore: "",
      playtime_hastily: "",
      playtime_normally: "",
      playtime_completely: "",
      screenshots: [],
      artwork: [],
      age_ratings: [],
      versions: [],
      languages: [],
      prices: [],
      genres: [],
      companies: [],
      music_composer: "",
      music_spotify_embed_url: "",
      music_youtube_video_url: "",
      game_platforms: [],
      is_esport: false,
      ...METADATA_DEFAULTS,
    },
  });

  // Reset form when initialData changes (e.g. loading a different game).
  // Use a ref to track the last applied data and avoid spurious resets
  // that would wipe user edits (e.g. after AI translation).
  const lastResetDataRef = useRef<AdminGameFormData | undefined>(undefined);
  useEffect(() => {
    if (initialData && initialData !== lastResetDataRef.current) {
      lastResetDataRef.current = initialData;
      form.reset(initialData);
    }
  }, [initialData, form]);

  const submitGame = useCallback(
    async (data: AdminGameFormData) => {
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        const url = mode === "create" ? "/api/admin/games" : `/api/admin/games/${gameId}`;
        await submitAdminEntity(
          url,
          mode === "create" ? "POST" : "PUT",
          buildGamePayload(data, mode),
          `Failed to ${mode} game`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : `Failed to ${mode} game`;
        setSubmitError(message);
        throw err;
      } finally {
        setIsSubmitting(false);
      }
    },
    [mode, gameId]
  );

  return {
    form,
    genres: referenceData?.genres ?? EMPTY,
    companies: referenceData?.companies ?? EMPTY,
    ratings: referenceData?.ratings ?? EMPTY,
    contentDescriptors: referenceData?.contentDescriptors ?? EMPTY,
    supportedLanguages: referenceData?.supportedLanguages ?? EMPTY,
    stores: referenceData?.stores ?? EMPTY,
    currencies: referenceData?.currencies ?? EMPTY,
    platforms: referenceData?.platforms ?? EMPTY,
    gamePlatforms: referenceData?.gamePlatforms ?? EMPTY,
    loadingOptions,
    submitGame,
    isSubmitting,
    submitError,
    refreshGamePlatforms,
  };
}
