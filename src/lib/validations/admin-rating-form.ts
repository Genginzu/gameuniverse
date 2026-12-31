import { z } from "zod";
import {
  DUPLICATE_LANGUAGE_MESSAGE,
  hasUniqueLanguageCodes,
  translationLanguageCodeSchema,
} from "@/lib/validations/translationLanguages";

/** An empty description means "no translation for this language". */
export const ratingTranslationSchema = z.object({
  language_code: translationLanguageCodeSchema,
  description: z.string().max(500, "La description ne peut pas dépasser 500 caractères"),
});

/** Empty input and null stay null ("age unknown"), instead of being coerced to 0. */
const toNullableNumber = (value: unknown) => {
  if (value === "" || value === null || value === undefined) return null;
  return typeof value === "string" ? Number(value) : value;
};

export const adminRatingFormSchema = z.object({
  code: z
    .string()
    .min(1, "Le code est requis")
    .max(10, "Le code ne peut pas dépasser 10 caractères"),
  display_name: z
    .string()
    .min(1, "Le nom d'affichage est requis")
    .max(50, "Le nom d'affichage ne peut pas dépasser 50 caractères"),
  minimum_age: z.preprocess(
    toNullableNumber,
    z
      .number("L'âge minimum doit être un nombre")
      .int("L'âge minimum doit être un entier")
      .min(0, "L'âge minimum ne peut pas être négatif")
      .nullable()
  ),
  color_hex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "La couleur doit être au format #RRGGBB")
    .optional()
    .or(z.literal("")),
  icon_url: z.string().url("L'URL de l'icône est invalide").optional().or(z.literal("")),
  sort_order: z.coerce
    .number()
    .int("L'ordre de tri doit être un entier")
    .min(0, "L'ordre de tri ne peut pas être négatif")
    .default(0),
  translations: z
    .array(ratingTranslationSchema)
    .default([])
    .refine(hasUniqueLanguageCodes, DUPLICATE_LANGUAGE_MESSAGE),
});
export type RatingFormData = z.infer<typeof adminRatingFormSchema>;
