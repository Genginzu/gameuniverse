import "server-only";

import type { DatabaseGameData } from "./gameDetailQuery";

interface DatabaseGameScreenshot {
  id: string;
  url: string;
  alt_text?: string;
  caption?: string;
  display_order?: number;
  is_featured?: boolean;
}
interface DatabaseGameArtwork {
  id: string;
  url: string;
  alt_text?: string;
  caption?: string;
  artwork_type?: string;
  display_order?: number;
  is_featured?: boolean;
}
interface DatabaseGameVideo {
  id: string;
  title: string;
  description?: string;
  url: string;
  thumbnail_url?: string;
  video_type?: string;
  duration_seconds?: number;
  display_order?: number;
  is_featured?: boolean;
}

/** Deduplicate by id (PostgREST can return duplicates with deep nested joins). */
function dedup<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export function mapGameMedia(game: DatabaseGameData) {
  return {
    coverImage: game.cover_image_url,
    backgroundImage: game.background_image_url,
    screenshots: dedup(
      game.game_screenshots
        ?.sort(
          (a: DatabaseGameScreenshot, b: DatabaseGameScreenshot) =>
            (a.display_order || 0) - (b.display_order || 0)
        )
        .map((screenshot: DatabaseGameScreenshot) => ({
          id: screenshot.id,
          url: screenshot.url,
          altText: screenshot.alt_text,
          caption: screenshot.caption,
          isFeatured: screenshot.is_featured || false,
        })) || []
    ),
    artwork: dedup(
      game.game_artwork
        ?.sort(
          (a: DatabaseGameArtwork, b: DatabaseGameArtwork) =>
            (a.display_order || 0) - (b.display_order || 0)
        )
        .map((art: DatabaseGameArtwork) => ({
          id: art.id,
          url: art.url,
          altText: art.alt_text,
          caption: art.caption,
          type: art.artwork_type || "unknown",
          isFeatured: art.is_featured || false,
        })) || []
    ),
    videos: dedup(
      game.game_videos
        ?.sort(
          (a: DatabaseGameVideo, b: DatabaseGameVideo) =>
            (a.display_order || 0) - (b.display_order || 0)
        )
        .map((video: DatabaseGameVideo) => ({
          id: video.id,
          title: video.title,
          description: video.description,
          url: video.url,
          thumbnailUrl: video.thumbnail_url,
          type: video.video_type || "unknown",
          duration: video.duration_seconds,
          isFeatured: video.is_featured || false,
        })) || []
    ),
  };
}
