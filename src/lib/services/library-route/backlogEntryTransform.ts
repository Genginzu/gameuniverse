/** Maps `user_library` backlog rows to `BacklogGame` and orders them for the backlog manager. */
import { estimateGameHours, computeRemainingHours } from "@/lib/services/backlog";
import type { BacklogGame, BacklogPriority } from "@/types/backlog";

interface TranslatedNameRow {
  name: string;
  language_code: string;
}

interface GenreRow {
  id: string;
  slug: string;
  genre_translations: TranslatedNameRow[] | null;
}

interface GameCompanyRow {
  role: string;
  is_primary: boolean;
  companies: { name: string } | null;
}

interface PlatformRow {
  id: string;
  platform_translations: TranslatedNameRow[] | null;
}

interface BacklogGameRow {
  id: string;
  slug: string;
  metascore: number | null;
  cover_image_url: string | null;
  background_color: string | null;
  playtime_hastily: number | null;
  playtime_normally: number | null;
  playtime_completely: number | null;
  game_translations: { title: string; language_code: string }[] | null;
  game_genres: { genres: GenreRow | null }[] | null;
  game_companies: GameCompanyRow[] | null;
  game_platforms: { platforms: PlatformRow | null }[] | null;
}

export interface BacklogEntryRow {
  id: string;
  game_id: string;
  status: string;
  added_at: string;
  play_time_hours: number | null;
  priority: number | null;
  backlog_position: number | null;
  games: BacklogGameRow | null;
}

function normalizePriority(value: number | null): BacklogPriority {
  if (value === 1 || value === 2 || value === 3) return value;
  return 0;
}

function frenchOrFirst<T extends { language_code: string }>(rows: T[] | null | undefined) {
  return rows?.find((row) => row.language_code === "fr") || rows?.[0];
}

function toGenres(game: BacklogGameRow) {
  return (
    game.game_genres?.map((gg) => ({
      id: gg.genres?.id,
      name: frenchOrFirst(gg.genres?.genre_translations)?.name || "Unknown Genre",
    })) || []
  );
}

function toPlatforms(game: BacklogGameRow) {
  return (
    game.game_platforms
      ?.map((gp) => {
        const platform = gp.platforms;
        if (!platform) return null;
        const name = frenchOrFirst(platform.platform_translations)?.name || "Unknown";
        return { id: platform.id, name };
      })
      .filter((p): p is { id: string; name: string } => p !== null) || []
  );
}

function toDeveloperName(game: BacklogGameRow): string {
  const companies = game.game_companies || [];
  const developer =
    companies.find((c) => c.role === "developer" && c.is_primary) ||
    companies.find((c) => c.role === "developer");
  return developer?.companies?.name || "Unknown Developer";
}

export function transformBacklogEntry(
  entry: BacklogEntryRow,
  playedHoursByGame: Map<string, number>
): BacklogGame | null {
  const game = entry.games;
  if (!game) return null;

  const estimatedHours = estimateGameHours({
    hastily: game.playtime_hastily,
    normally: game.playtime_normally,
    completely: game.playtime_completely,
  });

  return {
    id: game.id,
    slug: game.slug,
    title: frenchOrFirst(game.game_translations)?.title || "Untitled Game",
    coverImage: game.cover_image_url ?? undefined,
    backgroundColor: game.background_color ?? undefined,
    genres: toGenres(game),
    platforms: toPlatforms(game),
    developer: toDeveloperName(game),
    metascore: game.metascore ?? undefined,
    status: entry.status,
    addedAt: entry.added_at,
    priority: normalizePriority(entry.priority),
    backlogPosition: entry.backlog_position,
    playTimeHours: entry.play_time_hours ?? 0,
    estimatedHours,
    remainingHours: computeRemainingHours(estimatedHours, playedHoursByGame.get(game.id) ?? 0),
  };
}

/**
 * Sorts the backlog: manually ordered games first (ascending position),
 * then unordered games by priority (desc) and recency (added_at desc).
 */
export function sortBacklog(a: BacklogGame, b: BacklogGame): number {
  const aPos = a.backlogPosition;
  const bPos = b.backlogPosition;

  if (aPos !== null && bPos !== null) {
    if (aPos !== bPos) return aPos - bPos;
  } else if (aPos !== null) {
    return -1;
  } else if (bPos !== null) {
    return 1;
  }

  if (a.priority !== b.priority) return b.priority - a.priority;
  return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
}
