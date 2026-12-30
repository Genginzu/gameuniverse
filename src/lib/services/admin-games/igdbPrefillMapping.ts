/**
 * IGDB game -> admin form fields that need no local lookup (texts, dates,
 * images, videos, websites, multiplayer modes, rating). Used to pre-fill the
 * "duplicate a game" creation form; nothing is written.
 */
import type { IGDBGame, IGDBMultiplayerMode } from "@/types/igdb";
import type { AdminGameFormData } from "@/lib/validations/admin-game-form";
import { IGDBService } from "@/lib/services/igdbService";
import { transformIGDBToSupabase } from "@/lib/services/game-import/transform";
import { toGameMetadata } from "@/lib/services/igdbMetadata";

export type IgdbPrefillBase = Pick<
  AdminGameFormData,
  | "translations"
  | "cover_image_url"
  | "background_image_url"
  | "release_date"
  | "screenshots"
  | "artwork"
  | "videos"
  | "websites"
  | "multiplayer_modes"
  | "igdb_total_rating"
  | "igdb_total_rating_count"
>;

const imageUrl = (imageId: string) => IGDBService.buildImageUrl(imageId, "1080p");

const platformIdOf = (platform: IGDBMultiplayerMode["platform"]) =>
  typeof platform === "object" ? platform.id : (platform ?? null);

function toMultiplayerMode(mode: IGDBMultiplayerMode): AdminGameFormData["multiplayer_modes"][0] {
  return {
    igdb_platform_id: platformIdOf(mode.platform),
    campaign_coop: Boolean(mode.campaigncoop),
    drop_in: Boolean(mode.dropin),
    lan_coop: Boolean(mode.lancoop),
    offline_coop: Boolean(mode.offlinecoop),
    offline_coop_max: mode.offlinecoopmax ?? null,
    offline_max: mode.offlinemax ?? null,
    online_coop: Boolean(mode.onlinecoop),
    online_coop_max: mode.onlinecoopmax ?? null,
    online_max: mode.onlinemax ?? null,
    splitscreen: Boolean(mode.splitscreen),
    splitscreen_online: Boolean(mode.splitscreenonline),
  };
}

const roundedRating = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : Math.round(value * 100) / 100;

export function mapIgdbPrefillBase(igdbGame: IGDBGame): IgdbPrefillBase {
  const row = transformIGDBToSupabase(igdbGame);
  const metadata = toGameMetadata(igdbGame, ["websites", "multiplayer_modes", "igdb_rating"]);

  return {
    translations: [
      {
        language_code: "en",
        title: igdbGame.name,
        description: igdbGame.summary ?? "",
        storyline: igdbGame.storyline ?? "",
      },
    ],
    cover_image_url: row.cover_image_url ?? "",
    background_image_url: row.background_image_url ?? "",
    release_date: row.release_date ?? "",
    screenshots: (igdbGame.screenshots ?? []).map((shot, index) => ({
      url: imageUrl(shot.image_id),
      alt_text: "",
      caption: "",
      display_order: index,
      is_featured: index === 0,
    })),
    artwork: (igdbGame.artworks ?? []).map((art, index) => ({
      url: imageUrl(art.image_id),
      alt_text: "",
      caption: "",
      artwork_type: "promotional",
      display_order: index,
      is_featured: index === 0,
    })),
    videos: (igdbGame.videos ?? []).map((video, index) => ({
      url: `https://www.youtube.com/watch?v=${video.video_id}`,
      title: video.name || "Video",
      thumbnail_url: `https://img.youtube.com/vi/${video.video_id}/maxresdefault.jpg`,
      video_type: "trailer",
      display_order: index,
      is_featured: index === 0,
    })),
    websites: (metadata.websites ?? []).map((site) => ({
      url: site.url,
      type_id: site.type,
      trusted: site.trusted,
    })),
    multiplayer_modes: (metadata.multiplayer_modes ?? []).map(toMultiplayerMode),
    igdb_total_rating: roundedRating(metadata.rating?.total_rating),
    igdb_total_rating_count: metadata.rating?.total_rating_count ?? "",
  };
}
