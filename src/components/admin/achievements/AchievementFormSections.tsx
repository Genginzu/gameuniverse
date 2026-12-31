"use client";

import { type UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, FormItem, FormLabel, FormControl } from "@/components/ui/form";
import {
  ACHIEVEMENT_DESCRIPTION_MAX_LENGTH,
  ACHIEVEMENT_NAME_MAX_LENGTH,
  type AchievementFormData,
} from "@/lib/validations/admin-achievement-form";
import { AchievementFieldMessage } from "./AchievementFieldMessage";

/** An emptied number input stays empty (NaN): the schema then reports the field. */
function numberInputValue(value: number): number | "" {
  return Number.isNaN(value) ? "" : value;
}

interface TranslationsSectionProps {
  form: UseFormReturn<AchievementFormData>;
  t: (key: string) => string;
}

export function AchievementTranslationsSection({ form, t }: TranslationsSectionProps) {
  return (
    <div className="rounded-2xl border border-gray-200/60 bg-white/40 p-6 shadow-xs dark:border-gray-700/40 dark:bg-gray-800/60">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="nameFr"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("nameFr")}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t("nameFrPlaceholder")}
                  {...field}
                  maxLength={ACHIEVEMENT_NAME_MAX_LENGTH}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="nameEn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("nameEn")}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t("nameEnPlaceholder")}
                  {...field}
                  maxLength={ACHIEVEMENT_NAME_MAX_LENGTH}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="descriptionFr"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("descriptionFr")}</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={t("descriptionFrPlaceholder")}
                  {...field}
                  maxLength={ACHIEVEMENT_DESCRIPTION_MAX_LENGTH}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="descriptionEn"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("descriptionEn")}</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={t("descriptionEnPlaceholder")}
                  {...field}
                  maxLength={ACHIEVEMENT_DESCRIPTION_MAX_LENGTH}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}

export function AchievementNumericSection({ form, t }: TranslationsSectionProps) {
  return (
    <div className="rounded-2xl border border-gray-200/60 bg-white/40 p-6 shadow-xs dark:border-gray-700/40 dark:bg-gray-800/60">
      <div className="grid gap-5 sm:grid-cols-3">
        <FormField
          control={form.control}
          name="threshold"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("threshold")}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder={t("thresholdPlaceholder")}
                  {...field}
                  value={numberInputValue(field.value)}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="xpValue"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("xpValue")}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder={t("xpValuePlaceholder")}
                  {...field}
                  value={numberInputValue(field.value)}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="sortOrder"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("sortOrder")}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder={t("sortOrderPlaceholder")}
                  {...field}
                  value={numberInputValue(field.value)}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                />
              </FormControl>
              <AchievementFieldMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}
