import { describe, it, expect } from "vitest";
import { adminRoleFormSchema, roleQuerySchema } from "@/lib/validations/admin-role-form";

describe("adminRoleFormSchema", () => {
  it("passes with valid data", () => {
    const result = adminRoleFormSchema.parse({
      slug: "hero",
      translations: [{ language_code: "fr", name: "Héros" }],
    });
    expect(result.slug).toBe("hero");
    expect(result.translations).toHaveLength(1);
  });

  it("rejects slug too short (1 char)", () => {
    expect(() =>
      adminRoleFormSchema.parse({
        slug: "h",
        translations: [{ language_code: "fr", name: "Héros" }],
      })
    ).toThrow();
  });

  it("rejects slug with uppercase", () => {
    expect(() =>
      adminRoleFormSchema.parse({
        slug: "Hero",
        translations: [{ language_code: "fr", name: "Héros" }],
      })
    ).toThrow();
  });

  it("rejects empty translations array", () => {
    expect(() => adminRoleFormSchema.parse({ slug: "hero", translations: [] })).toThrow();
  });

  it("rejects translation without name", () => {
    expect(() =>
      adminRoleFormSchema.parse({
        slug: "hero",
        translations: [{ language_code: "fr" }],
      })
    ).toThrow();
  });

  it("accepts a language left empty when another one has a name", () => {
    const result = adminRoleFormSchema.safeParse({
      slug: "hero",
      translations: [
        { language_code: "fr", name: "Hero" },
        { language_code: "en", name: "" },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects translations where no language has a name, on the first name field", () => {
    const result = adminRoleFormSchema.safeParse({
      slug: "hero",
      translations: [
        { language_code: "fr", name: " " },
        { language_code: "en", name: "" },
      ],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["translations", 0, "name"]]);
  });

  it("rejects a description without its name", () => {
    const result = adminRoleFormSchema.safeParse({
      slug: "hero",
      translations: [
        { language_code: "fr", name: "Hero" },
        { language_code: "en", name: "", description: "Main character" },
      ],
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([["translations", 1, "name"]]);
  });
});

describe("roleQuerySchema", () => {
  it("applies defaults for empty input", () => {
    const result = roleQuerySchema.parse({});
    expect(result).toEqual({
      page: 1,
      limit: 20,
      sort_by: "slug",
      sort_order: "asc",
      locale: "fr",
    });
  });

  it("rejects invalid sort_by", () => {
    expect(() => roleQuerySchema.parse({ sort_by: "invalid" })).toThrow();
  });
});
