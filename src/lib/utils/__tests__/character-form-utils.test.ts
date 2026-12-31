import { describe, it, expect } from "vitest";
import { characterFormToPayload } from "@/lib/utils/character-form-utils";
import type { AdminCharacterFormData } from "@/lib/validations/admin-character-form";

const emptyTranslation = (language_code: string) => ({
  language_code,
  name: "",
  role: "",
  description: "",
  biography: "",
  weapons: "",
});

function formWith(translations: AdminCharacterFormData["translations"]): AdminCharacterFormData {
  return {
    slug: "triss-merigold",
    background_color: "",
    main_image_url: "",
    background_image_url: "",
    translations,
    games: [],
    relationships: [],
    media: [],
    role_ids: [],
    gender_id: null,
    species_id: null,
  };
}

describe("characterFormToPayload translations", () => {
  it("drops a language the admin left empty", () => {
    const payload = characterFormToPayload(
      formWith([emptyTranslation("fr"), { ...emptyTranslation("en"), name: "Triss Merigold" }])
    );

    expect(payload.translations).toEqual([
      {
        language_code: "en",
        name: "Triss Merigold",
        role: null,
        description: null,
        biography: null,
        weapons: null,
      },
    ]);
  });

  it("keeps a nameless translation with content under the first filled name", () => {
    const payload = characterFormToPayload(
      formWith([
        { ...emptyTranslation("fr"), description: "Une magicienne de Temeria." },
        { ...emptyTranslation("en"), name: "Triss Merigold" },
      ])
    );

    expect(payload.translations.map((t) => [t.language_code, t.name])).toEqual([
      ["fr", "Triss Merigold"],
      ["en", "Triss Merigold"],
    ]);
    expect(payload.translations[0].description).toBe("Une magicienne de Temeria.");
  });

  it("treats a whitespace-only name as empty", () => {
    const payload = characterFormToPayload(
      formWith([
        { ...emptyTranslation("fr"), name: "   " },
        { ...emptyTranslation("en"), name: "Geralt" },
      ])
    );

    expect(payload.translations.map((t) => t.language_code)).toEqual(["en"]);
  });
});
