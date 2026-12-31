import { z } from "zod";

import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_TIERS } from "@/types/achievement";

/** Matches `achievement_catalog.key VARCHAR(50)`: a longer key would fail the insert. */
export const ACHIEVEMENT_KEY_MAX_LENGTH = 50;
export const ACHIEVEMENT_ICON_MAX_LENGTH = 50;
export const ACHIEVEMENT_NAME_MAX_LENGTH = 200;
export const ACHIEVEMENT_DESCRIPTION_MAX_LENGTH = 500;

/**
 * Issue messages are keys of `adminAchievements.form.validation`, translated by the
 * form, so an English admin does not read French validation errors.
 */
export const ACHIEVEMENT_VALIDATION_KEYS = [
  "keyRequired",
  "keyTooLong",
  "keyFormat",
  "categoryRequired",
  "tierRequired",
  "thresholdInvalid",
  "xpValueInvalid",
  "iconRequired",
  "iconTooLong",
  "nameRequired",
  "nameTooLong",
  "descriptionRequired",
  "descriptionTooLong",
  "sortOrderInvalid",
] as const;

export type AchievementValidationKey = (typeof ACHIEVEMENT_VALIDATION_KEYS)[number];

const message = (key: AchievementValidationKey) => key;

function positiveInteger(key: AchievementValidationKey) {
  return z
    .number({ error: message(key) })
    .int(message(key))
    .positive(message(key));
}

function requiredText(
  maxLength: number,
  required: AchievementValidationKey,
  tooLong: AchievementValidationKey
) {
  return z
    .string({ error: message(required) })
    .trim()
    .min(1, message(required))
    .max(maxLength, message(tooLong));
}

export const adminAchievementFormSchema = z.object({
  key: z
    .string({ error: message("keyRequired") })
    .min(1, message("keyRequired"))
    .max(ACHIEVEMENT_KEY_MAX_LENGTH, message("keyTooLong"))
    .regex(/^[a-z][a-z0-9_]*$/, message("keyFormat")),
  category: z.enum(ACHIEVEMENT_CATEGORIES, { error: message("categoryRequired") }),
  tier: z.enum(ACHIEVEMENT_TIERS, { error: message("tierRequired") }),
  threshold: positiveInteger("thresholdInvalid"),
  xpValue: positiveInteger("xpValueInvalid"),
  icon: requiredText(ACHIEVEMENT_ICON_MAX_LENGTH, "iconRequired", "iconTooLong"),
  nameFr: requiredText(ACHIEVEMENT_NAME_MAX_LENGTH, "nameRequired", "nameTooLong"),
  nameEn: requiredText(ACHIEVEMENT_NAME_MAX_LENGTH, "nameRequired", "nameTooLong"),
  descriptionFr: requiredText(
    ACHIEVEMENT_DESCRIPTION_MAX_LENGTH,
    "descriptionRequired",
    "descriptionTooLong"
  ),
  descriptionEn: requiredText(
    ACHIEVEMENT_DESCRIPTION_MAX_LENGTH,
    "descriptionRequired",
    "descriptionTooLong"
  ),
  sortOrder: z
    .number({ error: message("sortOrderInvalid") })
    .int(message("sortOrderInvalid"))
    .min(0, message("sortOrderInvalid")),
});

export type AchievementFormData = z.infer<typeof adminAchievementFormSchema>;

/** Translation key of an adminAchievementFormSchema issue; unknown messages map to `invalid`. */
export function achievementValidationKey(issue: string): AchievementValidationKey | "invalid" {
  return (ACHIEVEMENT_VALIDATION_KEYS as readonly string[]).includes(issue)
    ? (issue as AchievementValidationKey)
    : "invalid";
}

export const ACHIEVEMENT_SORT_FIELDS = [
  "key",
  "category",
  "tier",
  "threshold",
  "xp_value",
  "name",
  "sort_order",
] as const;

export type AchievementSortField = (typeof ACHIEVEMENT_SORT_FIELDS)[number];

// Query parameters validation for admin achievement list
export const achievementQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sort_by: z.enum(ACHIEVEMENT_SORT_FIELDS).default("sort_order"),
  sort_order: z.enum(["asc", "desc"]).default("asc"),
  locale: z.enum(["fr", "en"]).catch("fr"),
});

export type AchievementQueryParams = z.infer<typeof achievementQuerySchema>;

// Validation for player achievement assign/revoke actions
export const playerAchievementActionSchema = z.object({
  userId: z.string().uuid("L'identifiant du joueur doit être un UUID valide"),
  achievementKey: z.string().min(1, "La clé du succès est requise"),
});
