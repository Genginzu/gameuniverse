import { describe, it, expect } from "vitest";
import { adminRatingFormSchema } from "@/lib/validations/admin-rating-form";
import { adminDescriptorFormSchema } from "@/lib/validations/admin-descriptor-form";

const baseRating = { code: "RP", display_name: "Rating Pending" };

describe("adminRatingFormSchema minimum_age", () => {
  it.each([null, "", undefined])("keeps an unknown age (%p) as null", (minimum_age) => {
    const result = adminRatingFormSchema.parse({ ...baseRating, minimum_age });
    expect(result.minimum_age).toBeNull();
  });

  it("coerces a numeric string", () => {
    expect(adminRatingFormSchema.parse({ ...baseRating, minimum_age: "16" }).minimum_age).toBe(16);
  });

  it("keeps 0 as 0", () => {
    expect(adminRatingFormSchema.parse({ ...baseRating, minimum_age: 0 }).minimum_age).toBe(0);
  });

  it("rejects a non-numeric string", () => {
    expect(adminRatingFormSchema.safeParse({ ...baseRating, minimum_age: "abc" }).success).toBe(
      false
    );
  });
});

describe("adminRatingFormSchema translations", () => {
  it("accepts an empty description (no translation for that language)", () => {
    const result = adminRatingFormSchema.safeParse({
      ...baseRating,
      minimum_age: null,
      translations: [
        { language_code: "fr", description: "" },
        { language_code: "en", description: "Pending" },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects the same language twice", () => {
    const result = adminRatingFormSchema.safeParse({
      ...baseRating,
      minimum_age: null,
      translations: [
        { language_code: "fr", description: "A" },
        { language_code: "fr", description: "B" },
      ],
    });
    expect(result.success).toBe(false);
  });

  it.each(["fra", "FR", "f", ""])("rejects the language code %p", (language_code) => {
    const result = adminRatingFormSchema.safeParse({
      ...baseRating,
      minimum_age: null,
      translations: [{ language_code, description: "A" }],
    });
    expect(result.success).toBe(false);
  });
});

describe("adminDescriptorFormSchema translations", () => {
  it("rejects the same language twice", () => {
    const result = adminDescriptorFormSchema.safeParse({
      code: "4",
      translations: [
        { language_code: "en", name: "Blood" },
        { language_code: "en", name: "Gore" },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a language code that does not fit languages.code", () => {
    const result = adminDescriptorFormSchema.safeParse({
      code: "4",
      translations: [{ language_code: "eng", name: "Blood" }],
    });
    expect(result.success).toBe(false);
  });
});
