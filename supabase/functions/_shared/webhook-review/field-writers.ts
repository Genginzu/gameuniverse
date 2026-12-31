/**
 * Writes the IGDB value of the fields the review policy accepted. Reuses
 * the import helpers so a webhook writes exactly what an import would.
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { logger } from "../logger.ts";
import { untypedTable } from "../untyped-table.ts";
import { type MetadataField, saveGameMetadata } from "../igdb-metadata.ts";
import type { IGDBGame } from "../igdb-types.ts";
import {
  ensureCompanies,
  ensureGenres,
  ensurePlatforms,
  linkCompanies,
  linkGenres,
  linkPlatforms,
} from "../game-import/entities.ts";
import { createMedia } from "../game-import/media.ts";
import { updateSimilarGames } from "../game-import/extras.ts";
import { updateAgeRatings } from "../game-import/age-ratings.ts";
import type { FieldValues, ReviewField } from "./incoming-values.ts";

export interface WriteSource {
  game: IGDBGame | null;
  payload: Record<string, unknown>;
  incoming: FieldValues;
}

const METADATA_WRITE_FIELDS: ReadonlySet<string> = new Set([
  "themes",
  "game_modes",
  "player_perspectives",
  "multiplayer_modes",
  "franchises",
  "keywords",
  "game_engines",
  "websites",
  "igdb_rating",
]);

const GAME_COLUMNS: Partial<Record<ReviewField, string>> = {
  slug: "slug",
  release_date: "release_date",
  metascore: "metascore",
  cover_image: "cover_image_url",
  background_image: "background_image_url",
};

const TRANSLATION_COLUMNS: Partial<Record<ReviewField, string>> = {
  name: "title",
  summary: "description",
  storyline: "storyline",
};

function columnValue(field: ReviewField, source: WriteSource): unknown {
  const value = source.incoming[field];
  const first = value?.display ?? value?.keys[0] ?? null;
  return field === "metascore" && first !== null ? Number(first) : first;
}

async function writeGameColumns(
  supabase: SupabaseClient,
  gameId: string,
  fields: ReviewField[],
  source: WriteSource
) {
  const update: Record<string, unknown> = {};
  for (const field of fields) update[GAME_COLUMNS[field]!] = columnValue(field, source);
  update.last_synced_at = new Date().toISOString();
  const { error } = await supabase.from("games").update(update).eq("id", gameId);
  if (error) throw new Error(`Failed to update game: ${error.message}`);
}

/** Returns false when there is no EN row and no title to create one. */
async function writeTranslation(
  supabase: SupabaseClient,
  gameId: string,
  fields: ReviewField[],
  source: WriteSource
): Promise<boolean> {
  const update: Record<string, unknown> = {};
  for (const field of fields) update[TRANSLATION_COLUMNS[field]!] = columnValue(field, source);
  const table = () => untypedTable(supabase, "game_translations");
  const { data } = await table()
    .select("game_id")
    .eq("game_id", gameId)
    .eq("language_code", "en")
    .maybeSingle();
  const title = source.payload.name;
  if (!data && typeof title !== "string") return false;
  const { error } = data
    ? await table().update(update).eq("game_id", gameId).eq("language_code", "en")
    : await table().insert({ game_id: gameId, language_code: "en", title, ...update });
  if (error) throw new Error(`Failed to write EN translation: ${error.message}`);
  return true;
}

async function replaceRows(supabase: SupabaseClient, table: string, gameId: string) {
  await untypedTable(supabase, table).delete().eq("game_id", gameId);
}

type RelationWriter = (supabase: SupabaseClient, gameId: string, game: IGDBGame) => Promise<void>;

const RELATION_WRITERS: Partial<Record<ReviewField, RelationWriter>> = {
  genres: async (s, id, game) => {
    const genreIds = await ensureGenres(game.genres ?? []);
    await replaceRows(s, "game_genres", id);
    await linkGenres(id, genreIds);
  },
  platforms: async (s, id, game) => {
    const platformIds = await ensurePlatforms(game);
    await replaceRows(s, "game_platforms", id);
    await linkPlatforms(id, platformIds);
  },
  companies: async (s, id, game) => {
    const { developerIds, publisherIds } = await ensureCompanies(game.involved_companies ?? []);
    await replaceRows(s, "game_companies", id);
    await linkCompanies(id, developerIds, "developer");
    await linkCompanies(id, publisherIds, "publisher");
  },
  screenshots: async (s, id, game) => {
    await replaceRows(s, "game_screenshots", id);
    await createMedia(id, { screenshots: game.screenshots } as IGDBGame);
  },
  artworks: async (s, id, game) => {
    await replaceRows(s, "game_artwork", id);
    await createMedia(id, { artworks: game.artworks } as IGDBGame);
  },
  videos: async (s, id, game) => {
    await replaceRows(s, "game_videos", id);
    await createMedia(id, { videos: game.videos } as IGDBGame);
  },
  age_ratings: async (_s, id, game) => {
    await updateAgeRatings(id, game);
  },
  similar_games: async (_s, id, game) => {
    await updateSimilarGames(id, game);
  },
};

/** Writes the given fields; returns those actually written. */
export async function writeFields(
  supabase: SupabaseClient,
  gameId: string,
  fields: ReviewField[],
  source: WriteSource
): Promise<ReviewField[]> {
  const written: ReviewField[] = [];
  const gameFields = fields.filter((field) => GAME_COLUMNS[field]);
  const translationFields = fields.filter((field) => TRANSLATION_COLUMNS[field]);
  const metadataFields = fields.filter((field) => METADATA_WRITE_FIELDS.has(field));
  const game = source.game ?? (source.payload as unknown as IGDBGame);

  if (gameFields.length > 0) {
    await writeGameColumns(supabase, gameId, gameFields, source);
    written.push(...gameFields);
  }
  if (translationFields.length > 0 && (await writeTranslation(supabase, gameId, translationFields, source))) {
    written.push(...translationFields);
  }
  for (const field of fields) {
    const writer = RELATION_WRITERS[field];
    if (!writer) continue;
    try {
      await writer(supabase, gameId, game);
      written.push(field);
    } catch (error) {
      logger.error("Webhook: failed to write field", { gameId, field, error: String(error) });
    }
  }
  if (metadataFields.length > 0) {
    try {
      await saveGameMetadata(supabase, gameId, game, metadataFields as MetadataField[]);
      written.push(...metadataFields);
    } catch (error) {
      logger.error("Webhook: failed to write metadata", { gameId, error: String(error) });
    }
  }
  return written;
}
