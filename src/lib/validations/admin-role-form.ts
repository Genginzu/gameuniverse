import { z } from "zod";

export const roleTranslationSchema = z.object({
  language_code: z.string().min(1),
  name: z.string().max(100),
  description: z.string().max(500).optional().or(z.literal("")),
});

/**
 * One translation per language; a language left without a name is skipped.
 * At least one name is required, and a description needs its name. Issues are
 * set on a `name` field so the form shows them under the language concerned.
 */
export const roleTranslationsSchema = z
  .array(roleTranslationSchema)
  .min(1, "Au moins une traduction est requise")
  .superRefine((translations, ctx) => {
    translations.forEach((translation, index) => {
      if (!translation.name.trim() && translation.description?.trim()) {
        ctx.addIssue({
          code: "custom",
          message: "Le nom est requis avec une description",
          path: [index, "name"],
        });
      }
    });
    if (!translations.some((translation) => translation.name.trim())) {
      ctx.addIssue({
        code: "custom",
        message: "Au moins un nom est requis",
        path: [0, "name"],
      });
    }
  });

export const adminRoleFormSchema = z.object({
  slug: z
    .string()
    .min(2, "Le slug doit contenir au moins 2 caractères")
    .max(50, "Le slug ne peut pas dépasser 50 caractères")
    .regex(/^[a-z]([a-z0-9-]*[a-z0-9])?$/, "Lettres minuscules, chiffres et tirets uniquement"),
  translations: roleTranslationsSchema,
});

export const updateRoleSchema = z.object({ translations: roleTranslationsSchema });

export type RoleFormData = z.infer<typeof adminRoleFormSchema>;
export type RoleTranslationData = z.infer<typeof roleTranslationSchema>;

export const roleQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sort_by: z.enum(["slug", "name"]).default("slug"),
  sort_order: z.enum(["asc", "desc"]).default("asc"),
  locale: z.string().default("fr"),
});

export type RoleQueryParams = z.infer<typeof roleQuerySchema>;
