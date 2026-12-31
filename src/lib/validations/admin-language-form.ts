import { z } from "zod";

/** BCP 47 tag: lowercase language subtag, then script (Hant), region (BR, 419) or variant subtags. */
export const LANGUAGE_CODE_PATTERN = /^[a-z]{2,3}(-(?:[A-Za-z]{2,8}|[0-9]{3}))*$/;

export const adminLanguageFormSchema = z.object({
  code: z
    .string()
    .min(2, "Le code doit contenir au moins 2 caractères")
    .max(10, "Le code ne peut pas dépasser 10 caractères")
    .regex(
      LANGUAGE_CODE_PATTERN,
      "Le code doit être un code de langue BCP 47 (ex : fr, pt-BR, zh-Hant)"
    ),
  name: z
    .string()
    .min(1, "Le nom est requis")
    .max(100, "Le nom ne peut pas dépasser 100 caractères"),
  native_name: z
    .string()
    .max(100, "Le nom natif ne peut pas dépasser 100 caractères")
    .optional()
    .or(z.literal("")),
});

export type LanguageFormData = z.infer<typeof adminLanguageFormSchema>;

export const languageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sort_by: z.enum(["code", "name"]).default("code"),
  sort_order: z.enum(["asc", "desc"]).default("asc"),
});

export type LanguageQueryParams = z.infer<typeof languageQuerySchema>;
