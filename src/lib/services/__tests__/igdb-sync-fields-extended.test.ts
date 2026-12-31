import { describe, it, expect, beforeEach, vi } from "vitest";

const { updateAgeRatings, updateLanguages } = vi.hoisted(() => ({
  updateAgeRatings: vi.fn(async () => {}),
  updateLanguages: vi.fn(async () => {}),
}));

vi.mock("@/lib/services/igdbService", () => ({
  IGDBService: { buildImageUrl: vi.fn() },
}));
vi.mock("../../../../scripts/igdb-import/games/video-transform", () => ({
  transformIgdbVideos: vi.fn(() => []),
}));
vi.mock("@/lib/services/game-import/age-ratings", () => ({ updateAgeRatings }));
vi.mock("@/lib/services/game-import/languages", () => ({ updateLanguages }));

import { syncAgeRatings, syncLanguages } from "@/lib/services/igdb-sync-fields-extended";
import type { IGDBGame } from "@/types/igdb";
import type { SyncSupabaseClient } from "@/lib/services/igdb-sync";

const supabase = {} as SyncSupabaseClient;
const game = {
  id: 1,
  name: "Test",
  slug: "test",
  age_ratings: [{ id: 1, organization: 2, rating_category: 8 }],
} as IGDBGame;

describe("syncAgeRatings", () => {
  beforeEach(() => {
    updateAgeRatings.mockClear();
  });

  it("delegates to the import logic (PEGI first, icons, descriptors)", async () => {
    await syncAgeRatings(supabase, "game-1", game);
    expect(updateAgeRatings).toHaveBeenCalledWith("game-1", game);
  });
});

describe("syncLanguages", () => {
  beforeEach(() => {
    updateLanguages.mockClear();
  });

  it("delegates to the import logic (canonical language names)", async () => {
    await syncLanguages(supabase, "game-1", game);
    expect(updateLanguages).toHaveBeenCalledWith("game-1", game);
  });
});
