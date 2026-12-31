import { z } from "zod";

export const COMMENT_MAX_LENGTH = 1000;

/**
 * Issue messages are keys of the `validation` group of each comment form namespace
 * (`characters.comments.form`, `admin.comments.editPage`), translated by the form.
 */
export const COMMENT_VALIDATION_KEYS = ["contentRequired", "contentTooLong"] as const;

export type CommentValidationKey = (typeof COMMENT_VALIDATION_KEYS)[number];

export const commentSchema = z.object({
  content: z
    .string()
    .refine((val) => val.trim().length > 0, "contentRequired" satisfies CommentValidationKey)
    .refine(
      (val) => val.trim().length <= COMMENT_MAX_LENGTH,
      "contentTooLong" satisfies CommentValidationKey
    ),
});

export type CommentInput = z.infer<typeof commentSchema>;

/** Translation key of a commentSchema issue message; unknown messages map to `invalid`. */
export function commentValidationKey(message: string): CommentValidationKey | "invalid" {
  return (COMMENT_VALIDATION_KEYS as readonly string[]).includes(message)
    ? (message as CommentValidationKey)
    : "invalid";
}
