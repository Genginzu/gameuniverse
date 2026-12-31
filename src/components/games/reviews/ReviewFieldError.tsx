"use client";

import { useReviewTranslations } from "@/hooks/useTranslations";
import { cn } from "@/lib/utils";
import { firstErrorMessage } from "@/lib/utils/firstErrorMessage";
import { REVIEW_VALIDATION_KEYS, type ReviewValidationKey } from "@/lib/validations/review";

interface ReviewFieldErrorProps {
  error: unknown;
  className?: string;
}

function isValidationKey(message: string): message is ReviewValidationKey {
  return (REVIEW_VALIDATION_KEYS as readonly string[]).includes(message);
}

/** Localized message of the first reviewSchema issue found in a form field error. */
export function ReviewFieldError({ error, className }: ReviewFieldErrorProps) {
  const t = useReviewTranslations();
  const message = firstErrorMessage(error);
  if (!message) return null;

  const key = isValidationKey(message) ? message : "invalid";
  return (
    <p role="alert" className={cn("text-destructive text-sm", className)}>
      {t(`validation.${key}`)}
    </p>
  );
}
