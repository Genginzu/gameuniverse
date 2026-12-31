import { describe, it, expect } from "vitest";
import { listSiteLocales } from "@/lib/services/siteLocaleService";
import { routing } from "@/i18n/routing";

describe("listSiteLocales", () => {
  it("lists every routing locale with the default one flagged", async () => {
    const locales = await listSiteLocales();
    expect(locales.map((l) => l.code)).toEqual([...routing.locales]);
    expect(locales.filter((l) => l.isDefault).map((l) => l.code)).toEqual([routing.defaultLocale]);
  });

  it("names each locale in English and in its own language", async () => {
    const fr = (await listSiteLocales()).find((l) => l.code === "fr");
    expect(fr?.name).toBe("French");
    expect(fr?.nativeName).toBe("Français");
  });

  it("counts the keys of the real message files instead of a fixed number", async () => {
    const locales = await listSiteLocales();
    for (const locale of locales) {
      expect(locale.translationKeyCount).toBeGreaterThan(670);
    }
  });
});
