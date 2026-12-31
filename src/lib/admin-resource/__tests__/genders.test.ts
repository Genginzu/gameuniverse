import { describe, it, expect } from "vitest";
import { genderOptionsResource, gendersResource } from "@/lib/admin-resource/resources/genders";

const listParams = (resource: typeof gendersResource) =>
  resource.listing.toParams(
    { filters: resource.listing.defaultFilters, page: 1 },
    { locale: "en", pathParams: {} }
  );

describe("gendersResource", () => {
  it("maps a raw row and defaults missing counts and translations", () => {
    expect(gendersResource.mapRow({ id: "g1", slug: "female" })).toEqual({
      id: "g1",
      slug: "female",
      characterCount: 0,
      translations: [],
    });
  });

  it("keeps provided counts and translations", () => {
    const translations = [{ language_code: "fr", name: "Femme" }];
    expect(
      gendersResource.mapRow({ id: "g1", slug: "female", characterCount: 4, translations })
    ).toEqual({ id: "g1", slug: "female", characterCount: 4, translations });
  });

  it("is keyed by id, exposes usage and does not force deletes", () => {
    expect(
      gendersResource.keyOf({ id: "g1", slug: "female", characterCount: 0, translations: [] })
    ).toBe("g1");
    expect(gendersResource.usage).toBe(true);
    expect(gendersResource.forceDelete).toBe(false);
    expect(gendersResource.localized).toBe(true);
  });

  it("sends the UI locale so the name sort follows the displayed names", () => {
    expect(listParams(gendersResource)).toMatchObject({ locale: "en", limit: 20 });
  });
});

describe("genderOptionsResource", () => {
  it("loads up to 100 genders so the character picker is not cut at one page", () => {
    expect(listParams(genderOptionsResource)).toMatchObject({ limit: 100, sort_by: "slug" });
    expect(genderOptionsResource.basePath({})).toBe("/api/admin/genders");
  });
});
