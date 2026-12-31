import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  detectCharacterChangedFields,
  trackCharacterFieldOverrides,
  type CharacterTrackedSnapshot,
} from "@/lib/services/admin-characters/trackCharacterFieldOverrides";
import type { CharacterPayload } from "@/types/admin-characters";

const stored: CharacterTrackedSnapshot = {
  main_image: "https://images.igdb.com/triss.jpg",
  gender_id: "11111111-1111-4111-8111-111111111111",
  species_id: null,
  translations: [
    {
      language_code: "en",
      name: "Triss Merigold",
      role: null,
      description: "A sorceress.",
      biography: null,
      weapons: null,
    },
  ],
  games: [
    { game_id: "22222222-2222-4222-8222-222222222222", is_primary: true },
    { game_id: "33333333-3333-4333-8333-333333333333", is_primary: false },
  ],
};

function unchangedPayload(): CharacterPayload {
  return {
    character: {
      slug: "triss-merigold",
      main_image: stored.main_image,
      background_image: null,
      background_color: null,
      gender_id: stored.gender_id,
      species_id: stored.species_id,
    },
    translations: [
      {
        language_code: "en",
        name: "Triss Merigold",
        role: null,
        description: "A sorceress.",
        biography: null,
        weapons: null,
      },
    ],
    games: [...stored.games].reverse().map((g) => ({ ...g, is_primary: !!g.is_primary })),
    relationships: [],
    media: [],
    role_ids: [],
  };
}

describe("detectCharacterChangedFields", () => {
  it("reports nothing when only order or untracked fields differ", () => {
    const payload = unchangedPayload();
    payload.character.slug = "triss";
    payload.character.background_color = "#123456";

    expect(detectCharacterChangedFields(stored, payload)).toEqual([]);
  });

  it("flags translations when any translated field changes", () => {
    const payload = unchangedPayload();
    payload.translations[0].weapons = "Magic";

    expect(detectCharacterChangedFields(stored, payload)).toEqual(["translations"]);
  });

  it("flags translations when a language is added", () => {
    const payload = unchangedPayload();
    payload.translations.push({ ...payload.translations[0], language_code: "fr" });

    expect(detectCharacterChangedFields(stored, payload)).toEqual(["translations"]);
  });

  it("flags image, gender, species and games independently", () => {
    const payload = unchangedPayload();
    payload.character.main_image = null;
    payload.character.gender_id = null;
    payload.character.species_id = "44444444-4444-4444-8444-444444444444";
    payload.games = [{ game_id: stored.games[0].game_id, is_primary: false }];

    expect(detectCharacterChangedFields(stored, payload)).toEqual([
      "main_image",
      "gender",
      "species",
      "games",
    ]);
  });
});

describe("trackCharacterFieldOverrides", () => {
  function fakeDb() {
    const upsert = vi.fn(async () => ({ error: null }));
    const db = { from: vi.fn(() => ({ upsert })) } as unknown as SupabaseClient;
    return { db, upsert };
  }

  it("upserts one override per changed field with the admin id", async () => {
    const { db, upsert } = fakeDb();
    const payload = unchangedPayload();
    payload.character.main_image = "https://example.com/new.jpg";

    await trackCharacterFieldOverrides(db, "char-1", "admin-1", stored, payload);

    expect(upsert).toHaveBeenCalledWith(
      [expect.objectContaining({ character_id: "char-1", field_name: "main_image", overridden_by: "admin-1" })],
      { onConflict: "character_id,field_name" }
    );
  });

  it("writes nothing when nothing changed", async () => {
    const { db, upsert } = fakeDb();

    await trackCharacterFieldOverrides(db, "char-1", "admin-1", stored, unchangedPayload());

    expect(upsert).not.toHaveBeenCalled();
  });
});
