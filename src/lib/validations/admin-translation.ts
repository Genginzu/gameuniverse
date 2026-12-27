import { z } from "zod";

/** Les 10 types d'entités supportés */
export const entityTypeSchema = z.enum([
  "games",
  "characters",
  "genres",
  "companies",
  "platforms",
  "character_roles",
  "genders",
  "species",
  "content_descriptors",
  "ratings",
]);

/** Paramètres de la route GET /api/admin/translations/missing */
export const missingQuerySchema = z.object({
  type: entityTypeSchema,
  status: z.enum(["missing", "complete"]).default("missing"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
});

/** Corps de la route POST /api/admin/translations/translate */
export const translateBodySchema = z.object({
  entityType: entityTypeSchema,
  entityId: z.string().uuid(),
  targetLang: z.string().length(2),
  saveToDb: z.boolean().default(true),
});

/** Corps de la route POST /api/admin/translations/translate-batch */
export const TRANSLATE_BATCH_MAX_ENTITIES = 20;

export const translateBatchBodySchema = z.object({
  entityType: entityTypeSchema,
  entityIds: z.array(z.string().uuid()).min(1).max(TRANSLATE_BATCH_MAX_ENTITIES),
  targetLang: z.string().length(2),
});

/** Corps de la route PUT /api/admin/translations/save */
export const saveTranslationBodySchema = z.object({
  entityType: entityTypeSchema,
  entityId: z.string().uuid(),
  targetLang: z.string().length(2),
  translations: z.record(z.string(), z.string()),
});

/** Corps de la route PUT /api/admin/translations/ai-settings */
export const translationModelBodySchema = z.object({
  model: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[\w.-]+\/[\w.:-]+$/),
});
