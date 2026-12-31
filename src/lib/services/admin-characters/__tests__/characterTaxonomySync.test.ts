import { describe, test, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";

const db = createSupabaseQueryMock();
const mocks = vi.hoisted(() => ({ getCharacterTaxonomy: vi.fn() }));

vi.mock("@/lib/services/igdbService", () => ({
  IGDBService: { getCharacterTaxonomy: mocks.getCharacterTaxonomy },
}));

const { syncCharacterTaxonomy } = await import(
  "@/lib/services/admin-characters/characterTaxonomySync"
);

const client = db.client as unknown as SupabaseClient;

describe("syncCharacterTaxonomy", () => {
  beforeEach(() => {
    db.reset();
    mocks.getCharacterTaxonomy.mockReset();
  });

  test("links the local species that matches the IGDB species id", async () => {
    mocks.getCharacterTaxonomy.mockResolvedValue({
      character_species: { id: 1, name: "Human" },
    });
    db.enqueue("species", { data: { id: "species-human" } });

    await syncCharacterTaxonomy(client, "char-1", 42, "species");

    expect(mocks.getCharacterTaxonomy).toHaveBeenCalledWith(42);
    expect(db.callsFor("species", "eq")).toEqual([["igdb_id", 1]]);
    const [update] = db.callsFor("characters", "update")[0] as [Record<string, unknown>];
    expect(update.species_id).toBe("species-human");
    expect(db.callsFor("characters", "eq")).toEqual([["id", "char-1"]]);
  });

  test("creates a missing local gender with an English translation", async () => {
    mocks.getCharacterTaxonomy.mockResolvedValue({
      character_gender: { id: 7, name: "Non Binary" },
    });
    db.enqueue("genders", { data: null }, { data: { id: "gender-new" } });

    await syncCharacterTaxonomy(client, "char-1", 42, "gender");

    expect(db.callsFor("genders", "insert")).toEqual([[{ slug: "non-binary", igdb_id: 7 }]]);
    expect(db.callsFor("gender_translations", "insert")).toEqual([
      [{ gender_id: "gender-new", language_code: "en", name: "Non Binary" }],
    ]);
    const [update] = db.callsFor("characters", "update")[0] as [Record<string, unknown>];
    expect(update.gender_id).toBe("gender-new");
  });

  test("clears the species when IGDB has none", async () => {
    mocks.getCharacterTaxonomy.mockResolvedValue({});

    await syncCharacterTaxonomy(client, "char-1", 42, "species");

    expect(db.callsFor("species", "select")).toEqual([]);
    const [update] = db.callsFor("characters", "update")[0] as [Record<string, unknown>];
    expect(update.species_id).toBeNull();
  });

  test("leaves the character untouched when the IGDB call fails", async () => {
    mocks.getCharacterTaxonomy.mockRejectedValue(new Error("IGDB character request failed (500)"));

    await expect(syncCharacterTaxonomy(client, "char-1", 42, "species")).rejects.toThrow("500");
    expect(db.callsFor("characters", "update")).toEqual([]);
  });

  test("fails when IGDB does not know the character", async () => {
    mocks.getCharacterTaxonomy.mockResolvedValue(null);

    await expect(syncCharacterTaxonomy(client, "char-1", 42, "species")).rejects.toThrow(
      "not found"
    );
    expect(db.callsFor("characters", "update")).toEqual([]);
  });
});
