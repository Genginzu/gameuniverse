import {
  IGDBAuthToken,
  IGDBGame,
  IGDBSearchResult,
  IGDBImageSize,
  IGDBTimeToBeat,
  IGDBAgeRating,
  IGDBGameVersion,
  IGDBDlcExtension,
  IGDBCharacter,
  IGDBCharacterTaxonomy,
} from "@/types/igdb";
import { logger } from "@/lib/logger";
import { releaseYearRange } from "@/lib/utils/igdbReleaseYear";
import { throttledIgdbRequest } from "./igdbHttp";
import { IGDB_METADATA_FIELDS } from "./igdbMetadata";
import {
  AGE_RATING_FIELDS,
  LANGUAGE_SUPPORT_FIELDS,
  buildNameContainsClause,
  groupBy,
  mapById,
  maxPopularityByType,
  type PopularityValues,
} from "./igdbQueryHelpers";

type ContentDescription = { id: number; category: number; description: string };

/** IGDB returns at most 500 rows per call. */
const IGDB_PAGE_SIZE = 500;
/** Safety cap of `queryAllPages`. */
const MAX_PAGED_ROWS = 5000;

/**
 * IGDB API client: Twitch OAuth token cache plus search, detail and batch queries.
 */
export class IGDBService {
  private static tokenCache: IGDBAuthToken | null = null;

  private static readonly TWITCH_AUTH_URL = "https://id.twitch.tv/oauth2/token";
  private static readonly IGDB_API_URL = "https://api.igdb.com/v4";
  private static readonly IMAGE_BASE_URL = "https://images.igdb.com/igdb/image/upload";

  /** Cached access token, refreshed 5 minutes before expiry. */
  static async getAccessToken(): Promise<string> {
    if (this.tokenCache && this.tokenCache.expires_at > Date.now()) {
      return this.tokenCache.access_token;
    }

    const clientId = process.env.IGDB_CLIENT_ID;
    const clientSecret = process.env.IGDB_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error(
        "IGDB credentials not configured. Please set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET environment variables."
      );
    }

    const response = await fetch(this.TWITCH_AUTH_URL, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "client_credentials",
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Failed to authenticate with Twitch: ${response.status} ${response.statusText} - ${errorText}`
      );
    }

    const tokenData = await response.json();

    this.tokenCache = {
      access_token: tokenData.access_token,
      expires_in: tokenData.expires_in,
      token_type: tokenData.token_type,
      expires_at: Date.now() + (tokenData.expires_in - 300) * 1000,
    };

    return this.tokenCache.access_token;
  }

  static buildImageUrl(imageId: string, size: IGDBImageSize): string {
    return `${this.IMAGE_BASE_URL}/t_${size}/${imageId}.jpg`;
  }

  /**
   * Authenticated POST to an arbitrary IGDB endpoint. Prefer one of the
   * dedicated helpers; use this for endpoints that don't have one.
   */
  static async rawQuery(endpoint: string, body: string): Promise<Response> {
    return this.igdbFetch(endpoint, body);
  }

  /**
   * Throttled, retried POST (see `igdbHttp.ts`). 429/5xx that outlast the
   * retries throw `IgdbUnavailableError`; other statuses are returned.
   * `cache: "no-store"` keeps Next.js from caching IGDB responses.
   */
  private static async igdbFetch(endpoint: string, body: string): Promise<Response> {
    const clientId = process.env.IGDB_CLIENT_ID;

    const send = async () => {
      const accessToken = await this.getAccessToken();
      if (!clientId) {
        throw new Error("IGDB_CLIENT_ID not configured");
      }
      return fetch(`${this.IGDB_API_URL}/${endpoint}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "Client-ID": clientId,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "text/plain",
        },
        body,
      });
    };

    return throttledIgdbRequest(endpoint, send, () => this.clearTokenCache());
  }

  /** Parsed rows of a query; throws on any HTTP error so callers never read it as "no data". */
  private static async queryOrThrow<T>(method: string, endpoint: string, body: string): Promise<T> {
    const response = await this.igdbFetch(endpoint, body);
    if (!response.ok) {
      throw new Error(`IGDB ${method} failed: ${response.status} ${await response.text()}`);
    }
    return response.json();
  }

  /**
   * Every row of a query, 500 per page (the IGDB maximum). `body` must not
   * contain `limit` / `offset`.
   */
  private static async queryAllPages<T>(
    method: string,
    endpoint: string,
    body: string
  ): Promise<T[]> {
    const rows: T[] = [];
    for (let offset = 0; offset < MAX_PAGED_ROWS; offset += IGDB_PAGE_SIZE) {
      const page = await this.queryOrThrow<T[]>(
        method,
        endpoint,
        `${body} limit ${IGDB_PAGE_SIZE}; offset ${offset};`
      );
      rows.push(...page);
      if (page.length < IGDB_PAGE_SIZE) break;
    }
    return rows;
  }

  private static async logFailure(method: string, response: Response): Promise<void> {
    logger.error(`IGDB ${method} failed`, {
      status: response.status,
      statusText: response.statusText,
      body: await response.text(),
    });
  }

  /** Runs a query and returns the parsed rows, or `fallback` (logged) on an HTTP error. */
  private static async queryOrFallback<T>(
    method: string,
    endpoint: string,
    body: string,
    fallback: T
  ): Promise<T> {
    const response = await this.igdbFetch(endpoint, body);
    if (!response.ok) {
      await this.logFailure(method, response);
      return fallback;
    }
    return response.json();
  }

  /**
   * Searches main games and standalone expansions (no editions) whose name contains
   * every query word, so "Dragon Quest Rei" finds "Dragon Quest Reimagined".
   */
  static async searchGames(query: string, limit: number = 10): Promise<IGDBSearchResult[]> {
    const body = `
      fields name, slug, cover.image_id, first_release_date, involved_companies.company.name, involved_companies.developer;
      where ${buildNameContainsClause(query)} & version_parent = null & (game_type = 0 | game_type = 4);
      limit ${limit};
    `;

    const response = await this.igdbFetch("games", body);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `IGDB search failed: ${response.status} ${response.statusText} - ${errorText}`
      );
    }

    const games: IGDBGame[] = await response.json();
    return games.map((game) => this.transformToSearchResult(game));
  }

  /**
   * Every IGDB game (main, standalone expansion, remake, remaster, expanded game,
   * port; no editions) whose name contains every query word, unranked.
   */
  static async searchAllGames(query: string): Promise<IGDBSearchResult[]> {
    const body = `
      fields name, slug, cover.image_id, first_release_date, involved_companies.company.name, involved_companies.developer;
      where ${buildNameContainsClause(query)} & version_parent = null & game_type = (0, 4, 8, 9, 10, 11);
      sort id asc;`;
    const games = await this.queryAllPages<IGDBGame>("searchAllGames", "games", body);
    return games.map((game) => this.transformToSearchResult(game));
  }

  private static transformToSearchResult(game: IGDBGame): IGDBSearchResult {
    return {
      id: game.id,
      name: game.name,
      slug: game.slug,
      cover_url: game.cover?.image_id
        ? this.buildImageUrl(game.cover.image_id, "cover_big")
        : undefined,
      release_year: game.first_release_date
        ? new Date(game.first_release_date * 1000).getFullYear()
        : undefined,
      developer: game.involved_companies?.find((ic) => ic.developer)?.company?.name,
    };
  }

  /** Full details of one game, or null if IGDB does not know it. */
  static async getGameDetails(igdbId: number): Promise<IGDBGame | null> {
    const body = `
      fields name, slug, summary, storyline, first_release_date, aggregated_rating,
             cover.image_id,
             screenshots.image_id,
             artworks.image_id,
             genres.id, genres.name, genres.slug,
             involved_companies.company.id, involved_companies.company.name, involved_companies.company.slug,
             involved_companies.developer, involved_companies.publisher,
             ${LANGUAGE_SUPPORT_FIELDS},
             ${AGE_RATING_FIELDS},
             platforms.id, platforms.name,
             videos.video_id, videos.name,
             ${IGDB_METADATA_FIELDS},
             dlcs, expansions, bundles, similar_games;
      where id = ${igdbId};
    `;

    const response = await this.igdbFetch("games", body);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `IGDB getGameDetails failed: ${response.status} ${response.statusText} - ${errorText}`
      );
    }

    const games: IGDBGame[] = await response.json();
    return games[0] ?? null;
  }

  /** One page (max 500, sorted by id) of IGDB game ids tagged with a theme. */
  static async getGameIdsByTheme(themeId: number, offset: number, limit = 500): Promise<number[]> {
    const body = `fields id; where themes = (${themeId}); sort id asc; limit ${limit}; offset ${offset};`;
    const response = await this.igdbFetch("games", body);
    if (!response.ok) {
      throw new Error(`IGDB getGameIdsByTheme failed: ${response.status} ${response.statusText}`);
    }
    const rows: Array<{ id: number }> = await response.json();
    return rows.map((row) => row.id);
  }

  /** IGDB game ids with the highest value for a popularity type (1 Visits, 2 Want to Play, 3 Playing). */
  static async getTopPopularityGameIds(popularityType: number, limit = 500): Promise<number[]> {
    const body = `fields game_id, value; where popularity_type = ${popularityType}; sort value desc; limit ${limit};`;
    const response = await this.igdbFetch("popularity_primitives", body);
    if (!response.ok) {
      throw new Error(`IGDB getTopPopularityGameIds failed: ${response.status}`);
    }
    const rows: Array<{ game_id: number }> = await response.json();
    return rows.map((row) => row.game_id);
  }

  /**
   * Keeps the ids worth auto-importing, in input order: main games, remakes and
   * remasters (no ports, DLCs, bundles, versions) that have a cover and are not
   * tagged Erotic (theme 42).
   */
  static async filterImportableGameIds(igdbIds: number[]): Promise<number[]> {
    if (igdbIds.length === 0) return [];
    const body = `fields id; where id = (${igdbIds.join(",")}) & themes != (42) & cover != null & game_type = (0,8,9) & version_parent = null; limit 500;`;
    const response = await this.igdbFetch("games", body);
    if (!response.ok) return [];
    const kept = new Set(((await response.json()) as Array<{ id: number }>).map((row) => row.id));
    return igdbIds.filter((id) => kept.has(id));
  }

  // --- Batch methods for granular enrichment tabs (throw on IGDB errors) ---

  static async getScreenshotsBatch(
    igdbIds: number[]
  ): Promise<Map<number, Array<{ image_id: string }>>> {
    return this.batchGameField(igdbIds, "screenshots.image_id", "screenshots");
  }

  static async getArtworksBatch(
    igdbIds: number[]
  ): Promise<Map<number, Array<{ image_id: string }>>> {
    return this.batchGameField(igdbIds, "artworks.image_id", "artworks");
  }

  static async getVideosBatch(
    igdbIds: number[]
  ): Promise<Map<number, Array<{ video_id: string; name?: string }>>> {
    return this.batchGameField(igdbIds, "videos.video_id, videos.name", "videos");
  }

  static async getClassificationsBatch(igdbIds: number[]): Promise<Map<number, IGDBGame>> {
    return this.batchGames(igdbIds, AGE_RATING_FIELDS);
  }

  static async getLanguagesBatch(igdbIds: number[]): Promise<Map<number, IGDBGame>> {
    return this.batchGames(igdbIds, LANGUAGE_SUPPORT_FIELDS);
  }

  /** Versions (editions) grouped by parent game id. */
  static async getVersionsBatch(igdbIds: number[]): Promise<Map<number, IGDBGameVersion[]>> {
    if (igdbIds.length === 0) return new Map();
    const body = `
      fields id, name, slug, version_title, summary, cover.image_id, version_parent;
      where version_parent = (${igdbIds.join(",")});
      sort id asc;
    `;
    const versions = await this.queryAllPages<IGDBGameVersion & { version_parent: number }>(
      "getVersionsBatch",
      "games",
      body
    );
    return groupBy(versions, (v) => v.version_parent);
  }

  /** Time-to-beat keyed by game id (first row wins). */
  static async getPlaytimeBatch(igdbIds: number[]): Promise<Map<number, IGDBTimeToBeat>> {
    const map = new Map<number, IGDBTimeToBeat>();
    if (igdbIds.length === 0) return map;
    const body = `
      fields game_id, hastily, normally, completely, count;
      where game_id = (${igdbIds.join(",")});
      sort id asc;
    `;
    const results = await this.queryAllPages<IGDBTimeToBeat>(
      "getPlaytimeBatch",
      "game_time_to_beats",
      body
    );
    for (const r of results) {
      if (r.game_id && !map.has(r.game_id)) map.set(r.game_id, r);
    }
    return map;
  }

  static async getPopularityBatch(igdbIds: number[]): Promise<Map<number, PopularityValues>> {
    const map = new Map<number, PopularityValues>();
    if (igdbIds.length === 0) return map;
    const body = `
      fields game_id, popularity_type, value;
      where game_id = (${igdbIds.join(",")}) & popularity_type = (1,2,3);
      sort id asc;
    `;
    const rows = await this.queryAllPages<{
      game_id: number;
      popularity_type: number;
      value: number;
    }>("getPopularityBatch", "popularity_primitives", body);
    for (const [gameId, gameRows] of groupBy(rows, (r) => r.game_id)) {
      map.set(gameId, maxPopularityByType(gameRows));
    }
    return map;
  }

  /** One array field of /games per id (missing field → empty array). */
  private static async batchGameField<T>(
    igdbIds: number[],
    fields: string,
    key: string
  ): Promise<Map<number, T[]>> {
    const games = await this.batchGames(igdbIds, fields);
    const map = new Map<number, T[]>();
    for (const [id, game] of games) {
      map.set(id, ((game as unknown as Record<string, unknown>)[key] as T[]) ?? []);
    }
    return map;
  }

  /** /games rows with the given fields, keyed by id. */
  private static async batchGames(
    igdbIds: number[],
    fields: string
  ): Promise<Map<number, IGDBGame>> {
    if (igdbIds.length === 0) return new Map();
    const body = `fields ${fields}; where id = (${igdbIds.join(",")}); limit ${igdbIds.length};`;
    return mapById(await this.queryOrThrow<IGDBGame[]>("batchGames", "games", body));
  }

  /**
   * Themes, modes, perspectives and franchises of up to 500 games.
   * Throws on IGDB errors: callers must not mistake a failed call for "no data".
   */
  static async getMetadataBatch(igdbIds: number[]): Promise<Map<number, IGDBGame>> {
    if (igdbIds.length === 0) return new Map();
    const body = `fields id, ${IGDB_METADATA_FIELDS}; where id = (${igdbIds.join(",")}); limit ${igdbIds.length};`;
    const response = await this.igdbFetch("games", body);
    if (!response.ok) {
      throw new Error(`IGDB metadata batch failed: ${response.status} ${await response.text()}`);
    }
    return mapById(await response.json());
  }

  /**
   * Max popularity values of one game for types 1-3. Null (logged) if the fetch
   * fails; missing primitives come back as null fields so the caller can still write a row.
   */
  static async getPopularityPrimitives(igdbId: number): Promise<PopularityValues | null> {
    const body = `
      fields popularity_type, value;
      where game_id = ${igdbId} & popularity_type = (1,2,3);
      limit 50;
    `;
    const rows = await this.queryOrFallback<Array<{
      popularity_type: number;
      value: number;
    }> | null>("getPopularityPrimitives", "popularity_primitives", body, null);
    return rows ? maxPopularityByType(rows) : null;
  }

  static async getTimeToBeat(igdbId: number): Promise<IGDBTimeToBeat | null> {
    const body = `
      fields game_id, hastily, normally, completely, count;
      where game_id = ${igdbId};
    `;
    const results = await this.queryOrFallback<IGDBTimeToBeat[]>(
      "getTimeToBeat",
      "game_time_to_beats",
      body,
      []
    );
    return results[0] ?? null;
  }

  /** Age ratings by id, with their content descriptions attached. */
  static async getAgeRatings(ageRatingIds: number[]): Promise<IGDBAgeRating[]> {
    if (!ageRatingIds || ageRatingIds.length === 0) return [];

    const body = `
      fields id, organization, rating_category, synopsis, rating_content_descriptions, rating_cover_url;
      where id = (${ageRatingIds.join(",")});
      limit 50;
    `;
    const ratings = await this.queryOrFallback<IGDBAgeRating[]>(
      "getAgeRatings",
      "age_ratings",
      body,
      []
    );

    const descriptionIds = ratings.flatMap((rating) => rating.rating_content_descriptions ?? []);
    if (descriptionIds.length === 0) return ratings;

    const descriptions = await this.getAgeRatingContentDescriptions(descriptionIds);
    const descriptionById = new Map(descriptions.map((cd) => [cd.id, cd]));

    for (const rating of ratings) {
      if (!rating.rating_content_descriptions) continue;
      rating.content_descriptions = rating.rating_content_descriptions
        .map((id) => descriptionById.get(id))
        .filter((cd): cd is ContentDescription => cd !== undefined)
        .map((cd) => ({ category: cd.category, description: cd.description }));
    }

    return ratings;
  }

  static async getAgeRatingContentDescriptions(
    contentDescIds: number[]
  ): Promise<ContentDescription[]> {
    if (!contentDescIds || contentDescIds.length === 0) return [];

    const body = `
      fields id, category, description;
      where id = (${[...new Set(contentDescIds)].join(",")});
      limit 100;
    `;
    return this.queryOrFallback<ContentDescription[]>(
      "getAgeRatingContentDescriptions",
      "age_rating_content_descriptions",
      body,
      []
    );
  }

  /** Editions (Collector's, Deluxe, GOTY…): games whose version_parent is `igdbId`. */
  static async getGameVersions(igdbId: number): Promise<IGDBGameVersion[]> {
    const body = `
      fields id, name, slug, version_title, summary, cover.image_id;
      where version_parent = ${igdbId};
      limit 50;
    `;
    return this.queryOrFallback<IGDBGameVersion[]>("getGameVersions", "games", body, []);
  }

  /** DLC, expansion and bundle details by IGDB id. Empty array on any error. */
  static async getDlcExtensions(ids: number[]): Promise<IGDBDlcExtension[]> {
    if (!ids || ids.length === 0) return [];

    try {
      const body = `
        fields name, slug, summary, game_type, first_release_date, cover.image_id;
        where id = (${[...new Set(ids)].join(",")});
        limit 500;
      `;
      return await this.queryOrFallback<IGDBDlcExtension[]>("getDlcExtensions", "games", body, []);
    } catch (error) {
      logger.error("Error fetching DLC/extensions from IGDB", { error });
      return [];
    }
  }

  static clearTokenCache(): void {
    this.tokenCache = null;
  }

  static getTokenCache(): IGDBAuthToken | null {
    return this.tokenCache;
  }

  /** A page of characters with gender, species and mug shot expanded. Empty array on error. */
  static async getCharactersBatch(offset: number, limit: number): Promise<IGDBCharacter[]> {
    const query = `
      fields name, slug, description, country_name, url, akas,
             character_gender.id, character_gender.name,
             character_species.id, character_species.name,
             mug_shot.image_id,
             games;
      sort id asc;
      limit ${limit};
      offset ${offset};
    `;

    try {
      const response = await this.igdbFetch("characters", query);

      if (!response.ok) {
        logger.error("IGDB getCharactersBatch failed", {
          status: response.status,
          error: await response.text(),
        });
        return [];
      }

      return await response.json();
    } catch (error) {
      logger.error("Error fetching characters from IGDB", { error });
      return [];
    }
  }

  static async getCharactersCount(): Promise<number> {
    try {
      const response = await this.igdbFetch("characters/count", "fields id;");
      if (!response.ok) return 0;
      const data = (await response.json()) as { count: number };
      return data.count;
    } catch {
      return 0;
    }
  }

  /**
   * IGDB gender and species of one character, or null when IGDB has no such
   * character. Throws on HTTP errors so a failed call never clears local data.
   */
  static async getCharacterTaxonomy(igdbId: number): Promise<IGDBCharacterTaxonomy | null> {
    const body = `fields character_gender.id, character_gender.name, character_species.id, character_species.name; where id = ${igdbId};`;
    const response = await this.igdbFetch("characters", body);
    if (!response.ok) {
      await this.logFailure("getCharacterTaxonomy", response);
      throw new Error(`IGDB character request failed (${response.status})`);
    }
    const rows = (await response.json()) as IGDBCharacterTaxonomy[];
    return rows[0] ?? null;
  }

  /**
   * Minimal games (id, name, cover) after `afterId`, sorted by id: cursor
   * pagination avoids IGDB's 10k offset limit.
   */
  static async getGamesBatch(
    afterId: number,
    limit: number = 500,
    releaseYear: number | null = null
  ): Promise<Array<{ id: number; name: string; cover?: { image_id: string } }>> {
    const yearRange = releaseYear === null ? null : releaseYearRange(releaseYear);
    const yearFilter = yearRange
      ? ` & first_release_date >= ${yearRange.start} & first_release_date < ${yearRange.end}`
      : "";
    const body = `
      fields name, cover.image_id;
      where version_parent = null & (game_type = 0 | game_type = 4) & id > ${afterId}${yearFilter};
      sort id asc;
      limit ${limit};
    `;

    const response = await this.igdbFetch("games", body);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`IGDB batch fetch failed: ${response.status} - ${errorText}`);
    }

    return response.json();
  }

  /** Lightweight call for aggregated_rating only; null when missing or zero. */
  static async getAggregatedRating(igdbId: number): Promise<number | null> {
    const body = `fields aggregated_rating; where id = ${igdbId};`;
    const response = await this.igdbFetch("games", body);
    if (!response.ok) return null;
    const games = await response.json();
    return games[0]?.aggregated_rating || null;
  }
}
