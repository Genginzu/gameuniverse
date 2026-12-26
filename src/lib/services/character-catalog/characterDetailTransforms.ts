/** Maps character detail rows (games, media, platforms) to the public API shape. */
import "server-only";

interface CharacterGameRow {
  games?: {
    id?: string;
    slug?: string;
    cover_image_url?: string | null;
    background_image_url?: string | null;
    release_date?: string | null;
    game_translations?: Array<{ title: string }>;
    game_platforms?: Array<{
      platforms?: {
        id: string;
        slug: string;
        icon_url?: string | null;
        platform_translations?: Array<{
          language_code: string;
          name: string;
          abbreviation?: string | null;
        }>;
      };
    }>;
  };
  is_primary?: boolean;
}

interface CharacterMediaRow {
  id: string;
  type: string;
  url: string;
  alt_text?: string | null;
  description?: string | null;
  title?: string | null;
  is_featured?: boolean | null;
  display_order?: number | null;
  thumbnail_url?: string | null;
}

interface CharacterRow {
  main_image?: string | null;
  background_image?: string | null;
  character_media?: CharacterMediaRow[];
}

export function buildGames(characterGames: CharacterGameRow[]) {
  return (
    characterGames
      ?.map((cg) => ({
        id: cg.games?.id,
        slug: cg.games?.slug,
        title: cg.games?.game_translations?.[0]?.title || "Unknown",
        coverImage: cg.games?.cover_image_url,
        backgroundImage: cg.games?.background_image_url,
        releaseYear: cg.games?.release_date
          ? new Date(cg.games.release_date).getFullYear()
          : undefined,
        isPrimary: cg.is_primary || false,
      }))
      .sort(
        (a: { isPrimary: boolean; title: string }, b: { isPrimary: boolean; title: string }) => {
          if (a.isPrimary && !b.isPrimary) return -1;
          if (!a.isPrimary && b.isPrimary) return 1;
          return a.title.localeCompare(b.title);
        }
      ) || []
  );
}

const sortByOrder = (a: { display_order?: number | null }, b: { display_order?: number | null }) =>
  (a.display_order || 0) - (b.display_order || 0);

function mediaOfType(items: CharacterMediaRow[], type: string) {
  return items.filter((m) => m.type === type).sort(sortByOrder);
}

export function buildMedia(character: CharacterRow) {
  const items = character.character_media || [];

  return {
    mainImage: character.main_image,
    backgroundImage: character.background_image,
    screenshots: mediaOfType(items, "screenshot").map((m) => ({
      id: m.id,
      url: m.url,
      altText: m.alt_text,
      caption: m.description,
      isFeatured: m.is_featured || false,
    })),
    artwork: mediaOfType(items, "artwork").map((m) => ({
      id: m.id,
      url: m.url,
      altText: m.alt_text,
      caption: m.description,
      type: m.title || "artwork",
      isFeatured: m.is_featured || false,
    })),
    videos: mediaOfType(items, "video").map((m) => ({
      id: m.id,
      title: m.title || "Video",
      description: m.description,
      url: m.url,
      thumbnailUrl: m.thumbnail_url,
      type: "video",
      isFeatured: m.is_featured || false,
    })),
  };
}

export function buildPlatforms(characterGames: CharacterGameRow[], locale: string) {
  const map = new Map<
    string,
    { id: string; slug: string; name: string; abbreviation: string | null; iconUrl: string | null }
  >();

  for (const cg of characterGames ?? []) {
    for (const gp of cg.games?.game_platforms ?? []) {
      const p = gp.platforms;
      if (!p || map.has(p.id)) continue;
      const trs = p.platform_translations ?? [];
      const tr =
        trs.find((t) => t.language_code === locale) ||
        trs.find((t) => t.language_code === "en") ||
        trs[0];
      map.set(p.id, {
        id: p.id,
        slug: p.slug,
        name: tr?.name || p.slug,
        abbreviation: tr?.abbreviation || null,
        iconUrl: p.icon_url ?? null,
      });
    }
  }

  return Array.from(map.values());
}
