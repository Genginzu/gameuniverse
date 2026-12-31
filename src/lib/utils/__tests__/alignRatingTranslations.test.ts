import { describe, it, expect } from "vitest";
import { alignRatingTranslations, isAlignedWith } from "@/lib/utils/alignRatingTranslations";

describe("alignRatingTranslations", () => {
  it("orders the translations like the language codes", () => {
    const aligned = alignRatingTranslations(
      [
        { language_code: "en", description: "Teen" },
        { language_code: "fr", description: "Adolescent" },
      ],
      ["fr", "en"]
    );
    expect(aligned).toEqual([
      { language_code: "fr", description: "Adolescent" },
      { language_code: "en", description: "Teen" },
    ]);
  });

  it("adds an empty entry for a missing language and drops unknown ones", () => {
    const aligned = alignRatingTranslations([{ language_code: "de", description: "X" }], ["fr"]);
    expect(aligned).toEqual([{ language_code: "fr", description: "" }]);
  });
});

describe("isAlignedWith", () => {
  it("detects a same-length array in another order", () => {
    const translations = [
      { language_code: "en", description: "" },
      { language_code: "fr", description: "" },
    ];
    expect(isAlignedWith(translations, ["fr", "en"])).toBe(false);
    expect(isAlignedWith(translations, ["en", "fr"])).toBe(true);
  });
});
