import { describe, it, expect } from "vitest";
import { languageCodeFromLocale } from "@/lib/utils/languageCode";
import { languageCodeFromLocale as denoLanguageCodeFromLocale } from "../../../../supabase/functions/_shared/game-import/languageCode.ts";

const IGDB_LOCALES: Array<[string, string]> = [
  ["zh-CN", "zh-Hans"],
  ["zh-TW", "zh-Hant"],
  ["pt-BR", "pt-BR"],
  ["pt-PT", "pt"],
  ["es-ES", "es"],
  ["es-MX", "es"],
  ["en-US", "en"],
  ["en-GB", "en"],
  ["fr-FR", "fr"],
  ["nb-NO", "nb"],
  ["ja-JP", "ja"],
];

describe("languageCodeFromLocale", () => {
  it.each(IGDB_LOCALES)("maps the IGDB locale %s to %s", (locale, code) => {
    expect(languageCodeFromLocale(locale)).toBe(code);
  });

  it("ignores the case and surrounding spaces of the locale", () => {
    expect(languageCodeFromLocale(" ZH-tw ")).toBe("zh-Hant");
  });

  it("keeps a locale without region as is", () => {
    expect(languageCodeFromLocale("de")).toBe("de");
  });

  it.each(IGDB_LOCALES)("gives the same code on the Deno side for %s", (locale) => {
    expect(denoLanguageCodeFromLocale(locale)).toBe(languageCodeFromLocale(locale));
  });
});
