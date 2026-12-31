"use client";

import { type UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { routing } from "@/i18n/routing";
import type { DescriptorFormData } from "@/lib/validations/admin-descriptor-form";

interface DescriptorLanguageSelectProps {
  form: UseFormReturn<DescriptorFormData>;
  index: number;
  takenCodes: string[];
}

/** Language of one descriptor translation, limited to the site locales not used elsewhere. */
export function DescriptorLanguageSelect({
  form,
  index,
  takenCodes,
}: DescriptorLanguageSelectProps) {
  const t = useTranslations("admin.ageClassifications.descriptors.form");
  const tLocales = useTranslations("admin.ageClassifications.locales");

  return (
    <FormField
      control={form.control}
      name={`translations.${index}.language_code`}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t("languageCode")}</FormLabel>
          <Select onValueChange={field.onChange} value={field.value}>
            <FormControl>
              <SelectTrigger className="text-base">
                <SelectValue placeholder={t("languageCodePlaceholder")} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {routing.locales.map((code) => (
                <SelectItem
                  key={code}
                  value={code}
                  disabled={code !== field.value && takenCodes.includes(code)}
                >
                  {tLocales(code)} ({code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
