import type {
  GlobalSearchRequest,
  GlobalSearchResponse,
  GlobalSearchResult,
} from "@/types/global-search";
import { CharacterService } from "./characterService";
import { HybridSearchService } from "./hybridSearchService";
import { PlayerService } from "./playerService";
import {
  searchCoaches,
  searchEsportProPlayers,
  searchEsportTeams,
} from "./globalSearchEsportQueries";
import { logger } from "@/lib/logger";

const DEFAULT_LIMIT = 5;
/** "No limit" for games: every local match, and IGDB's max page. */
const UNLIMITED_LOCAL_GAMES = 10000;
const MAX_IGDB_GAMES = 499;
/** fetchCharactersFromDB post-filters by game id, so fetch a larger batch. */
const GAME_CORRELATION_BATCH = 50;

type SearchGames = GlobalSearchResult["games"];
type SearchCharacters = GlobalSearchResult["characters"];

/** Settled value, or `fallback` with the failure logged and appended to `errors`. */
function valueOr<T>(
  result: PromiseSettledResult<T>,
  fallback: T,
  label: string,
  errors: string[]
): T {
  if (result.status === "fulfilled") return result.value;
  const message = `${label} search failed: ${String(result.reason)}`;
  logger.error(message);
  errors.push(message);
  return fallback;
}

/** Newest first; games without a release year go last. */
function byReleaseYearDesc(a: { releaseYear?: number }, b: { releaseYear?: number }): number {
  if (!a.releaseYear && !b.releaseYear) return 0;
  if (!a.releaseYear) return 1;
  if (!b.releaseYear) return -1;
  return b.releaseYear - a.releaseYear;
}

/**
 * Parallel search across games, characters, players, esport teams, esport pro
 * players and coaches. One failing source never hides the others' results.
 */
export class GlobalSearchService {
  static async search(request: GlobalSearchRequest): Promise<GlobalSearchResult> {
    const {
      query,
      locale = "fr",
      gamesLimit,
      charactersLimit = DEFAULT_LIMIT,
      playersLimit = DEFAULT_LIMIT,
      teamsLimit = DEFAULT_LIMIT,
      proPlayersLimit = DEFAULT_LIMIT,
      coachesLimit = DEFAULT_LIMIT,
    } = request;

    const [
      gamesResult,
      charactersResult,
      playersResult,
      teamsResult,
      proPlayersResult,
      coachesResult,
    ] = await Promise.allSettled([
      this.searchGames(query, locale, gamesLimit),
      this.searchCharacters(query, locale, charactersLimit),
      this.searchPlayers(query, playersLimit),
      searchEsportTeams(query, teamsLimit),
      searchEsportProPlayers(query, proPlayersLimit),
      searchCoaches(query, coachesLimit),
    ]);

    const errors: string[] = [];
    const games = valueOr<SearchGames>(gamesResult, { local: [], igdb: [] }, "Games", errors);
    const characters = valueOr(charactersResult, [], "Characters", errors);
    const players = valueOr(playersResult, [], "Players", errors);
    const teams = valueOr(teamsResult, [], "Teams", errors);
    const proPlayers = valueOr(proPlayersResult, [], "Pro players", errors);
    const coaches = valueOr(coachesResult, [], "Coaches", errors);

    return {
      games,
      characters: await this.enrichCharactersWithGameCorrelation(
        characters,
        games.local,
        locale,
        charactersLimit
      ),
      players,
      teams,
      proPlayers,
      coaches,
      errors,
    };
  }

  /** Maps a raw result to the display-oriented API response, with counts. */
  static toGlobalSearchResponse(result: GlobalSearchResult): GlobalSearchResponse {
    const localGames = result.games.local.map((game) => ({
      id: game.id,
      igdbId: game.igdbId,
      slug: game.slug,
      title: game.title,
      coverUrl: game.coverImage,
      developer: game.developer || undefined,
      releaseYear: game.releaseYear,
      source: "local" as const,
    }));

    const igdbGames = result.games.igdb.map((game) => ({
      id: String(game.id),
      igdbId: game.id,
      slug: game.slug,
      title: game.name,
      coverUrl: game.cover_url,
      developer: game.developer,
      releaseYear: game.release_year,
      source: "igdb" as const,
    }));

    const games = [...localGames, ...igdbGames].sort(byReleaseYearDesc);

    const characters = result.characters.map((character) => ({
      id: character.id,
      slug: character.slug,
      name: character.name,
      mainImage: character.mainImage,
      role: character.role,
      primaryGame: character.primaryGame,
    }));

    const players = result.players.map((player) => ({
      id: player.id,
      username: player.fullName ?? player.id,
      avatarUrl: player.avatarUrl ?? undefined,
    }));

    // teams, proPlayers and coaches are already in their public shape
    const { teams, proPlayers, coaches } = result;

    return {
      games,
      characters,
      players,
      teams,
      proPlayers,
      coaches,
      counts: {
        games: games.length,
        characters: characters.length,
        players: players.length,
        teams: teams.length,
        proPlayers: proPlayers.length,
        coaches: coaches.length,
      },
    };
  }

  /** Local Supabase + IGDB games. */
  private static async searchGames(
    query: string,
    locale: string,
    limit?: number
  ): Promise<SearchGames> {
    const result = await HybridSearchService.search({
      query,
      locale,
      localLimit: limit ?? UNLIMITED_LOCAL_GAMES,
      igdbLimit: MAX_IGDB_GAMES,
    });

    return { local: result.localGames, igdb: result.igdbGames };
  }

  private static async searchCharacters(
    query: string,
    locale: string,
    limit: number
  ): Promise<SearchCharacters> {
    const result = await CharacterService.fetchCharacters({
      search: query,
      locale,
      limit,
      page: 1,
    });
    return result.characters;
  }

  private static async searchPlayers(
    query: string,
    limit: number
  ): Promise<GlobalSearchResult["players"]> {
    const result = await PlayerService.fetchPlayersFromDB({ search: query, limit, page: 1 });
    return result.players;
  }

  /**
   * Appends characters linked to the matched local games. Name-matched
   * characters come first and win on duplicate ids.
   */
  private static async enrichCharactersWithGameCorrelation(
    nameMatchedCharacters: SearchCharacters,
    localGames: SearchGames["local"],
    locale: string,
    limit: number
  ): Promise<SearchCharacters> {
    if (localGames.length === 0) return nameMatchedCharacters;

    try {
      const result = await CharacterService.fetchCharactersFromDB({
        games: localGames.map((g) => g.id),
        locale,
        limit: GAME_CORRELATION_BATCH,
        page: 1,
      });

      const existingIds = new Set(nameMatchedCharacters.map((c) => c.id));
      const gameCorrelated = result.characters.filter((c) => !existingIds.has(c.id));

      return [...nameMatchedCharacters, ...gameCorrelated].slice(0, limit);
    } catch (error) {
      logger.error("Game-character correlation failed", { error });
      return nameMatchedCharacters;
    }
  }
}
