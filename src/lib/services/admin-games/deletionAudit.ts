import "server-only";

/** Game columns plus related row counts, logged before a deletion for audit purposes. */
export const GAME_DELETION_AUDIT_SELECT = `
  id,
  slug,
  game_translations(count),
  game_genres(count),
  game_companies(count),
  game_screenshots(count),
  game_artwork(count),
  game_videos(count),
  game_prices(count)
`;

type CountRelation = Array<{ count: number }> | null | undefined;

interface GameWithRelatedCounts {
  game_translations?: CountRelation;
  game_genres?: CountRelation;
  game_companies?: CountRelation;
  game_screenshots?: CountRelation;
  game_artwork?: CountRelation;
  game_videos?: CountRelation;
  game_prices?: CountRelation;
}

export function relatedDataCounts(game: GameWithRelatedCounts) {
  return {
    translations: game.game_translations?.[0]?.count || 0,
    genres: game.game_genres?.[0]?.count || 0,
    companies: game.game_companies?.[0]?.count || 0,
    screenshots: game.game_screenshots?.[0]?.count || 0,
    artwork: game.game_artwork?.[0]?.count || 0,
    videos: game.game_videos?.[0]?.count || 0,
    prices: game.game_prices?.[0]?.count || 0,
  };
}
