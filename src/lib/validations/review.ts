import { z } from "zod";
import { sanitizeRichText } from "@/lib/utils/sanitizeRichText";

/**
 * Extracts plain text from HTML by stripping all tags.
 * Used to validate content length and emptiness on the raw text.
 */
export function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

/**
 * Issue messages are keys of `gameDetails.reviews.validation` so the forms can
 * show them in the user's locale (see ReviewFieldError).
 */
export const REVIEW_VALIDATION_KEYS = [
  "ratingRequired",
  "ratingInteger",
  "ratingMin",
  "ratingMax",
  "contentRequired",
  "contentTooLong",
  "pointEmpty",
  "pointTooLong",
  "positivePointsMax",
  "negativePointsMax",
] as const;

export type ReviewValidationKey = (typeof REVIEW_VALIDATION_KEYS)[number];

const pointSchema = z
  .string()
  .min(1, "pointEmpty" satisfies ReviewValidationKey)
  .max(200, "pointTooLong" satisfies ReviewValidationKey);

export const reviewSchema = z.object({
  rating: z
    .number({ error: "ratingRequired" satisfies ReviewValidationKey })
    .int("ratingInteger" satisfies ReviewValidationKey)
    .min(0, "ratingMin" satisfies ReviewValidationKey)
    .max(20, "ratingMax" satisfies ReviewValidationKey),
  content: z
    .string()
    .transform(sanitizeRichText)
    .refine(
      (val) => stripHtmlTags(val).length > 0,
      "contentRequired" satisfies ReviewValidationKey
    )
    .refine(
      (val) => stripHtmlTags(val).length <= 5000,
      "contentTooLong" satisfies ReviewValidationKey
    ),
  positivePoints: z
    .array(pointSchema)
    .max(10, "positivePointsMax" satisfies ReviewValidationKey),
  negativePoints: z
    .array(pointSchema)
    .max(10, "negativePointsMax" satisfies ReviewValidationKey),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
