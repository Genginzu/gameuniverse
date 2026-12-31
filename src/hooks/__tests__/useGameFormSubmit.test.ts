import { describe, expect, it } from "vitest";
import { buildGamePayload } from "@/hooks/useGameFormSubmit";
import type { AdminGameFormData } from "@/lib/validations/admin-game-form";
import { METADATA_DEFAULTS } from "@/lib/utils/game-api-transform";

function formData(overrides: Partial<AdminGameFormData>): AdminGameFormData {
  return {
    slug: "game",
    translations: [],
    genres: [],
    companies: [],
    screenshots: [],
    artwork: [],
    age_ratings: [],
    versions: [],
    languages: [],
    prices: [],
    videos: [],
    game_platforms: [],
    is_esport: false,
    ...METADATA_DEFAULTS,
    ...overrides,
  } as AdminGameFormData;
}

describe("buildGamePayload", () => {
  it("sends the storyline of every translation", () => {
    const payload = buildGamePayload(
      formData({
        translations: [{ language_code: "en", title: "Game", description: "", storyline: "Story" }],
      }),
      "edit"
    );
    expect(payload.translations).toEqual([
      { language_code: "en", title: "Game", description: null, storyline: "Story" },
    ]);
  });

  it("keeps a translation without title when it has texts, titled from EN", () => {
    const payload = buildGamePayload(
      formData({
        translations: [
          { language_code: "en", title: "Game", description: "", storyline: "" },
          { language_code: "fr", title: "", description: "Résumé", storyline: "" },
        ],
      }),
      "edit"
    );
    expect(payload.translations).toContainEqual({
      language_code: "fr",
      title: "Game",
      description: "Résumé",
      storyline: null,
    });
  });

  it("drops a translation with no text at all", () => {
    const payload = buildGamePayload(
      formData({
        translations: [
          { language_code: "en", title: "Game", description: "", storyline: "" },
          { language_code: "fr", title: "", description: "", storyline: "" },
        ],
      }),
      "edit"
    );
    expect(payload.translations.map((t) => t.language_code)).toEqual(["en"]);
  });

  it("does not send metadata or music that failed to load", () => {
    const payload = buildGamePayload(
      formData({
        translations: [{ language_code: "en", title: "Game", description: "", storyline: "" }],
        metadata_loaded: false,
        music_loaded: false,
      }),
      "edit"
    );
    expect(payload.metadata).toBeUndefined();
    expect(payload.music).toBeUndefined();
  });

  it("sends videos with their position", () => {
    const payload = buildGamePayload(
      formData({
        translations: [{ language_code: "en", title: "Game", description: "", storyline: "" }],
        videos: [
          { url: "https://www.youtube.com/watch?v=abc", title: "", is_featured: true },
        ],
      }),
      "edit"
    );
    expect(payload.videos).toEqual([
      expect.objectContaining({
        url: "https://www.youtube.com/watch?v=abc",
        title: "Trailer",
        display_order: 0,
        is_featured: true,
      }),
    ]);
  });
});
