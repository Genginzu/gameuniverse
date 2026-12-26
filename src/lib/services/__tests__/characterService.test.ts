import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { CharacterService } from "@/lib/services/characterService";
import type {
  CharacterDetails,
  CharacterSummary,
  CharacterMedia,
  CharacterGame,
  CharacterRelationship,
} from "@/types/character";

const mockApi = vi.fn();
vi.mock("@/lib/internal-api/callInternalApi", () => ({
  callInternalApi: (path: string) => mockApi(path),
}));

function apiResult(body: unknown, status = 200) {
  return { status, ok: status >= 200 && status < 300, body };
}

describe("CharacterService", () => {
  let originalFetch: typeof fetch;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  const mockCharacterGame: CharacterGame = {
    id: "game-1",
    slug: "test-game",
    title: "Test Game",
    coverImage: "https://example.com/cover.jpg",
    backgroundImage: "https://example.com/bg.jpg",
    releaseYear: 2024,
    isPrimary: true,
  };

  const mockCharacterMedia: CharacterMedia = {
    mainImage: "https://example.com/main.jpg",
    backgroundImage: "https://example.com/bg.jpg",
    screenshots: [
      {
        id: "ss-1",
        url: "https://example.com/ss1.jpg",
        altText: "Screenshot 1",
        isFeatured: true,
      },
    ],
    artwork: [
      {
        id: "art-1",
        url: "https://example.com/art1.jpg",
        type: "concept",
        isFeatured: false,
      },
    ],
    videos: [],
  };

  const mockRelationship: CharacterRelationship = {
    id: "rel-1",
    relatedCharacter: {
      id: "char-2",
      slug: "related-character",
      name: "Related Character",
      mainImage: "https://example.com/related.jpg",
      role: "Ally",
    },
    relationshipType: "ally",
    description: "A trusted ally",
  };

  const mockCharacterDetails: CharacterDetails = {
    id: "char-1",
    slug: "test-character",
    name: "Test Character",
    role: "Hero",
    description: "A test character description",
    biography: "Full biography of the character",
    weapons: "Sword, Shield",
    backgroundColor: "#1a1a2e",
    games: [mockCharacterGame],
    primaryGame: "Test Game",
    media: mockCharacterMedia,
    relationships: [mockRelationship],
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: "2024-01-15T00:00:00Z",
  };

  const mockCharacterSummary: CharacterSummary = {
    id: "char-1",
    slug: "test-character",
    name: "Test Character",
    role: "Hero",
    description: "A test character description",
    mainImage: "https://example.com/main.jpg",
    backgroundColor: "#1a1a2e",
    primaryGame: "Test Game",
    gamesCount: 1,
  };

  beforeEach(() => {
    mockApi.mockReset();
    originalFetch = globalThis.fetch;
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  describe("fetchCharacterDetails", () => {
    it("should fetch character details successfully", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharacterDetails));

      const result = await CharacterService.fetchCharacterDetails("test-character", "en");

      expect(result).toEqual(mockCharacterDetails);
      expect(mockApi).toHaveBeenCalled();
    });

    it("should return null for 404 response", async () => {
      mockApi.mockResolvedValue(apiResult({ error: "error" }, 404));

      const result = await CharacterService.fetchCharacterDetails("non-existent", "en");

      expect(result).toBeNull();
    });

    it("should throw error for non-404 error responses", async () => {
      mockApi.mockResolvedValue(apiResult({ error: "error" }, 500));

      await expect(CharacterService.fetchCharacterDetails("test-character", "en")).rejects.toThrow(
        "Failed to fetch character details"
      );
    });

    it("should use default locale when not provided", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharacterDetails));

      await CharacterService.fetchCharacterDetails("test-character");

      expect(mockApi).toHaveBeenCalledWith(expect.stringContaining("locale=fr"));
    });

    it("should handle network errors", async () => {
      mockApi.mockRejectedValue(new Error("Network error"));

      await expect(CharacterService.fetchCharacterDetails("test-character", "en")).rejects.toThrow(
        "Network error"
      );
    });
  });

  describe("fetchCharacters", () => {
    const mockCharactersResponse = {
      characters: [mockCharacterSummary],
      pagination: {
        currentPage: 1,
        totalPages: 1,
        totalCount: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    };

    it("should fetch characters list successfully", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharactersResponse));

      const result = await CharacterService.fetchCharacters();

      expect(result.characters).toHaveLength(1);
      expect(result.characters[0]).toEqual(mockCharacterSummary);
      expect(result.pagination.totalCount).toBe(1);
    });

    it("should pass search parameter", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharactersResponse));

      await CharacterService.fetchCharacters({ search: "test" });

      expect(mockApi).toHaveBeenCalledWith(expect.stringContaining("search=test"));
    });

    it("should pass games filter parameter", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharactersResponse));

      await CharacterService.fetchCharacters({ games: ["game-1", "game-2"] });

      expect(mockApi).toHaveBeenCalledWith(expect.stringContaining("games=game-1%2Cgame-2"));
    });

    it("should pass roles filter parameter", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharactersResponse));

      await CharacterService.fetchCharacters({ roles: ["Hero", "Villain"] });

      expect(mockApi).toHaveBeenCalledWith(expect.stringContaining("roles=Hero%2CVillain"));
    });

    it("should pass pagination parameters", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharactersResponse));

      await CharacterService.fetchCharacters({ page: 2, limit: 10 });

      expect(mockApi).toHaveBeenCalledWith(expect.stringMatching(/page=2.*limit=10|limit=10.*page=2/));
    });

    it("should handle items format response", async () => {
      const itemsResponse = {
        items: [mockCharacterSummary],
        pagination: mockCharactersResponse.pagination,
      };
      mockApi.mockResolvedValue(apiResult(itemsResponse));

      const result = await CharacterService.fetchCharacters();

      expect(result.characters).toHaveLength(1);
      expect(result.characters[0]).toEqual(mockCharacterSummary);
    });

    it("should throw error on failed fetch", async () => {
      mockApi.mockResolvedValue(apiResult({ error: "error" }, 500));

      await expect(CharacterService.fetchCharacters()).rejects.toThrow(
        "Failed to fetch character list"
      );
    });
  });

  describe("characterExists", () => {
    it("should return true when character exists", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharacterDetails));

      const result = await CharacterService.characterExists("test-character", "en");

      expect(result).toBe(true);
    });

    it("should return false when character does not exist", async () => {
      mockApi.mockResolvedValue(apiResult({ error: "error" }, 404));

      const result = await CharacterService.characterExists("non-existent", "en");

      expect(result).toBe(false);
    });

    it("should return false on error", async () => {
      mockApi.mockRejectedValue(new Error("Network error"));

      const result = await CharacterService.characterExists("test-character", "en");

      expect(result).toBe(false);
    });

    it("should use default locale when not provided", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharacterDetails));

      await CharacterService.characterExists("test-character");

      expect(mockApi).toHaveBeenCalledWith(expect.stringContaining("locale=fr"));
    });
  });

  describe("generateCharacterMetadata", () => {
    it("should generate metadata for existing character", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharacterDetails));

      const result = await CharacterService.generateCharacterMetadata("test-character", "en");

      expect(result.title).toBe("Test Character - Gamers Universe");
      expect(result.description).toBe("A test character description");
      expect(result.openGraph?.title).toBe("Test Character");
    });

    it("should generate metadata with main image", async () => {
      mockApi.mockResolvedValue(apiResult(mockCharacterDetails));

      const result = await CharacterService.generateCharacterMetadata("test-character", "en");

      expect(result.openGraph?.images).toContain("https://example.com/main.jpg");
    });

    it("should generate French metadata when locale is fr", async () => {
      const characterWithoutDescription = { ...mockCharacterDetails, description: undefined };
      mockApi.mockResolvedValue(apiResult(characterWithoutDescription));

      const result = await CharacterService.generateCharacterMetadata("test-character", "fr");

      expect(result.description).toContain("Découvrez");
      expect(result.description).toContain("Test Character");
    });

    it("should generate English metadata when locale is en", async () => {
      const characterWithoutDescription = { ...mockCharacterDetails, description: undefined };
      mockApi.mockResolvedValue(apiResult(characterWithoutDescription));

      const result = await CharacterService.generateCharacterMetadata("test-character", "en");

      expect(result.description).toContain("Discover");
      expect(result.description).toContain("Test Character");
    });

    it("should include primary game in description", async () => {
      const characterWithoutDescription = { ...mockCharacterDetails, description: undefined };
      mockApi.mockResolvedValue(apiResult(characterWithoutDescription));

      const result = await CharacterService.generateCharacterMetadata("test-character", "en");

      expect(result.description).toContain("Test Game");
    });

    it("should return not found metadata when character does not exist", async () => {
      mockApi.mockResolvedValue(apiResult({ error: "error" }, 404));

      const result = await CharacterService.generateCharacterMetadata("non-existent", "en");

      expect(result.title).toContain("not found");
    });

    it("should return error metadata on fetch error", async () => {
      mockApi.mockRejectedValue(new Error("Network error"));

      const result = await CharacterService.generateCharacterMetadata("test-character", "en");

      expect(result.title).toBe("Error");
    });

    it("should return French error metadata on fetch error with fr locale", async () => {
      mockApi.mockRejectedValue(new Error("Network error"));

      const result = await CharacterService.generateCharacterMetadata("test-character", "fr");

      expect(result.title).toBe("Erreur");
    });
  });
});
