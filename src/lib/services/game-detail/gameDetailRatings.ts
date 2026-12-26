import "server-only";

import type { DatabaseGameData } from "./gameDetailQuery";

interface DatabaseGameRating {
  is_primary?: boolean;
  assigned_date?: string;
  ratings?: {
    code?: string;
    display_name?: string;
    minimum_age?: number;
    color_hex?: string;
    icon_url?: string;
    rating_systems?: { name?: string; code?: string };
  };
  game_rating_descriptors?: Array<{
    content_descriptors: {
      code: string;
      content_descriptor_translations: Array<{
        name: string;
        description: string | null;
        language_code?: string;
      }>;
    };
  }>;
}

function processRating(gr: DatabaseGameRating, locale: string) {
  return {
    system: gr.ratings?.rating_systems?.name,
    systemCode: gr.ratings?.rating_systems?.code,
    rating: gr.ratings?.display_name,
    ratingCode: gr.ratings?.code,
    minimumAge: gr.ratings?.minimum_age,
    colorHex: gr.ratings?.color_hex,
    iconUrl: gr.ratings?.icon_url,
    assignedDate: gr.assigned_date,
    isPrimary: gr.is_primary,
    contentDescriptors:
      gr.game_rating_descriptors?.map((grd) => {
        const cdTranslations = grd.content_descriptors?.content_descriptor_translations ?? [];
        const cdt =
          cdTranslations.find((t) => t.language_code === locale) || cdTranslations[0] || null;
        return {
          code: grd.content_descriptors?.code,
          name: cdt?.name,
          description: cdt?.description,
        };
      }) || [],
  };
}

/** Process ratings - get all ratings, not just primary. */
export function mapGameRatings(game: DatabaseGameData, locale: string) {
  // Sort ratings: PEGI first, then by system name
  const gameRatingsArray = game.game_ratings || [];
  const sortedGameRatings =
    gameRatingsArray.length > 0
      ? [...gameRatingsArray].sort((a: DatabaseGameRating, b: DatabaseGameRating) => {
          const aCode = a.ratings?.rating_systems?.code?.toUpperCase() || "";
          const bCode = b.ratings?.rating_systems?.code?.toUpperCase() || "";
          // PEGI comes first
          if (aCode === "PEGI" && bCode !== "PEGI") return -1;
          if (bCode === "PEGI" && aCode !== "PEGI") return 1;
          // Then alphabetically by system code
          return aCode.localeCompare(bCode);
        })
      : [];

  const ageRatings = sortedGameRatings.map((gr: DatabaseGameRating) => processRating(gr, locale));
  const primaryRating = gameRatingsArray.find((gr: DatabaseGameRating) => gr.is_primary);
  const ageRating = primaryRating ? processRating(primaryRating, locale) : null;

  return { ageRating, ageRatings };
}
