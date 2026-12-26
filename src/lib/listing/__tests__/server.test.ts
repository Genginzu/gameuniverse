import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const mockCallInternalApi = vi.fn();
vi.mock("@/lib/internal-api/callInternalApi", () => ({
  callInternalApi: (path: string) => mockCallInternalApi(path),
}));

import { charactersListing } from "@/lib/listing/resources/characters";
import { esportLiveListing, esportPlayersListing } from "@/lib/listing/resources/esport";
import { gamesListing, trendingListing, upcomingListing } from "@/lib/listing/resources/games";
import { tagPostsListing } from "@/lib/listing/resources/posts";
import { fetchInternalApi, fetchListingDefault } from "@/lib/listing/server";
import { buildListingUrl, defaultListingState } from "@/lib/listing/url";
import { logger } from "@/lib/logger";
import type { ListingContext, ListingResource } from "@/types/listing";

function result(body: unknown, status = 200) {
  return { status, ok: status >= 200 && status < 300, body };
}

describe("fetchListingDefault", () => {
  beforeEach(() => {
    mockCallInternalApi.mockResolvedValue(result({ ok: true }));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each<[string, ListingResource<object>, ListingContext]>([
    ["games", gamesListing, { locale: "fr" }],
    ["trending", trendingListing, { locale: "en" }],
    ["upcoming", upcomingListing, { locale: "fr" }],
    ["characters", charactersListing, { locale: "en" }],
    ["esport live", esportLiveListing, { locale: "fr" }],
    ["esport players", esportPlayersListing, { locale: "fr" }],
    ["tag posts", tagPostsListing, { locale: "fr", pathParams: { tag: "rpg" } }],
  ])("reads the same default URL as the client key for %s", async (_name, resource, context) => {
    await fetchListingDefault(resource, context);

    const clientKey = buildListingUrl(resource, defaultListingState(resource), context);
    expect(mockCallInternalApi).toHaveBeenCalledWith(clientKey);
  });

  it("asks the games API for descriptions so the ISR payload matches the client", async () => {
    await fetchListingDefault(gamesListing, { locale: "fr" });
    expect(mockCallInternalApi.mock.calls[0][0]).toContain("fields=description");
  });

  it("returns the parsed payload on success", async () => {
    mockCallInternalApi.mockResolvedValueOnce(result({ games: [], pagination: { totalCount: 0 } }));
    await expect(fetchListingDefault(gamesListing, { locale: "fr" })).resolves.toEqual({
      games: [],
      pagination: { totalCount: 0 },
    });
  });

  it("logs and returns undefined on a non-ok response", async () => {
    mockCallInternalApi.mockResolvedValueOnce(result({ error: "boom" }, 500));
    await expect(fetchListingDefault(gamesListing, { locale: "fr" })).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalled();
  });

  it("logs and returns undefined when the route throws", async () => {
    mockCallInternalApi.mockRejectedValueOnce(new Error("database down"));
    await expect(fetchInternalApi("/api/home?locale=fr")).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });
});
