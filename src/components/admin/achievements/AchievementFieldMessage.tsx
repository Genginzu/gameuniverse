"use client";

import { useTranslations } from "next-intl";
import { useFormField } from "@/components/ui/form";
import { achievementValidationKey } from "@/lib/validations/admin-achievement-form";

/** FormMessage for the achievement form: schema issues are translation keys. */
export function AchievementFieldMessage() {
  const t = useTranslations("adminAchievements.form.validation");
  const { error, formMessageId } = useFormField();
  if (!error) return null;

  return (
    <p id={formMessageId} className="text-destructive text-sm font-medium">
      {t(achievementValidationKey(String(error.message ?? "")))}
    </p>
  );
}
