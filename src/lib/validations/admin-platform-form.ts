import { z } from "zod";

/**
 * Schémas Zod du formulaire admin de plateforme (création/modification).
 * Un nom vide retire la traduction de cette langue : seule une langue nommée est exigée.
 */

export const platformTranslationSchema = z.object({
  language_code: z.string().min(1),
  name: z.string().max(100),
  abbreviation: z.string().max(20).optional().or(z.literal("")),
});

export type PlatformTranslationData = z.infer<typeof platformTranslationSchema>;

export function hasTranslationName(translation: PlatformTranslationData): boolean {
  return translation.name.trim().length > 0;
}

const slugSchema = z
  .string()
  .min(2, "Le slug doit contenir au moins 2 caractères")
  .max(50, "Le slug ne peut pas dépasser 50 caractères")
  .regex(/^[a-z]([a-z0-9-]*[a-z0-9])?$/, "Lettres minuscules, chiffres et tirets uniquement");

/** Iconify icon name (`mdi:sony-playstation`) chosen with the IconPicker, or an image URL. */
const iconSchema = z.string().max(200).optional();

const translationsSchema = z
  .array(platformTranslationSchema)
  .refine((translations) => translations.some(hasTranslationName), {
    message: "Au moins un nom (FR ou EN) est requis",
    path: [0, "name"],
  });

export const adminPlatformFormSchema = z.object({
  slug: slugSchema,
  iconUrl: iconSchema,
  translations: translationsSchema,
});

export const adminPlatformUpdateSchema = z.object({
  slug: slugSchema.optional(),
  iconUrl: iconSchema,
  translations: translationsSchema,
});

export type PlatformFormData = z.infer<typeof adminPlatformFormSchema>;
export type PlatformUpdateData = z.infer<typeof adminPlatformUpdateSchema>;

/** Validation des query params pour le listing admin des plateformes */
export const platformQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sort_by: z.enum(["slug", "name", "game_count"]).default("slug"),
  sort_order: z.enum(["asc", "desc"]).default("asc"),
  locale: z.string().default("fr"),
});

export type PlatformQueryParams = z.infer<typeof platformQuerySchema>;
