"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale } from "next-intl";
import { submitAdminEntity } from "@/lib/admin-resource/defineAdminForm";
import { useCharacterFormOptions } from "@/hooks/useCharacterFormOptions";
import {
  adminCharacterFormSchema,
  type AdminCharacterFormData,
} from "@/lib/validations/admin-character-form";
import type { AvailableCharacter, AvailableGame, AvailableRole } from "@/types/admin-characters";

export type { AvailableCharacter, AvailableGame, AvailableRole };

export interface UseCharacterFormReturn {
  form: UseFormReturn<AdminCharacterFormData>;
  /** Games linked to the character, plus those picked since the form opened */
  knownGames: AvailableGame[];
  /** Related characters, plus those picked since the form opened */
  knownCharacters: AvailableCharacter[];
  availableRoles: AvailableRole[];
  rememberGame: (game: AvailableGame) => void;
  rememberCharacter: (character: AvailableCharacter) => void;
  loadingOptions: boolean;
  submitCharacter: (data: AdminCharacterFormData) => Promise<void>;
  isSubmitting: boolean;
  submitError: string | null;
}

const DEFAULT_VALUES = (): AdminCharacterFormData => ({
  slug: "",
  background_color: "",
  main_image_url: "",
  background_image_url: "",
  translations: [
    { language_code: "fr", name: "", role: "", description: "", biography: "", weapons: "" },
    { language_code: "en", name: "", role: "", description: "", biography: "", weapons: "" },
  ],
  games: [],
  relationships: [],
  media: [],
  role_ids: [],
  gender_id: null,
  species_id: null,
});

export function useCharacterForm(
  mode: "create" | "edit",
  initialData?: AdminCharacterFormData,
  characterId?: string
): UseCharacterFormReturn {
  const locale = useLocale();
  const options = useCharacterFormOptions(locale, initialData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<AdminCharacterFormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(adminCharacterFormSchema) as any,
    defaultValues: initialData ?? DEFAULT_VALUES(),
  });

  // Reset form when initialData changes (edit mode)
  useEffect(() => {
    if (initialData) {
      form.reset(initialData);
    }
  }, [initialData]);

  const submitCharacter = useCallback(
    async (data: AdminCharacterFormData) => {
      setIsSubmitting(true);
      setSubmitError(null);

      try {
        const url =
          mode === "create" ? "/api/admin/characters" : `/api/admin/characters/${characterId}`;
        await submitAdminEntity(
          url,
          mode === "create" ? "POST" : "PUT",
          data,
          `Failed to ${mode} character`
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : `Failed to ${mode} character`;
        setSubmitError(message);
        throw err;
      } finally {
        setIsSubmitting(false);
      }
    },
    [mode, characterId]
  );

  return { form, ...options, submitCharacter, isSubmitting, submitError };
}
