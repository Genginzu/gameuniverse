/**
 * Platform import helpers for the IGDB bulk import script.
 * Handles creating platforms and linking them to games.
 */

import { createScriptClient } from "../shared/supabase-client";
import { slugify } from "./sql-entities";
import type { IGDBGame } from "../../../src/types/igdb";

/**
 * Ensures all platforms from an IGDB game exist in the database (matched by igdb_id).
 * New platforms get an EN translation.
 *
 * @returns Platform UUIDs (from our DB) for the game's platforms
 */
export async function ensurePlatforms(igdbGame: IGDBGame, verbose: boolean): Promise<string[]> {
  if (!igdbGame.platforms || igdbGame.platforms.length === 0) {
    if (verbose) {
      console.log(`[Importer] No platforms for game: ${igdbGame.name}`);
    }
    return [];
  }

  const supabase = createScriptClient();
  const platformIds: string[] = [];

  for (const igdbPlatform of igdbGame.platforms) {
    const name = igdbPlatform.name || `platform-${igdbPlatform.id}`;
    const slug = slugify(name);

    const { data: existing } = await supabase
      .from("platforms")
      .select("id")
      .eq("igdb_id", igdbPlatform.id)
      .single();

    if (existing) {
      platformIds.push(existing.id);
      if (verbose) {
        console.log(`[Importer] Platform exists: ${name} (igdb_id: ${igdbPlatform.id})`);
      }
      continue;
    }

    const { data: newPlatform, error } = await supabase
      .from("platforms")
      .insert({ slug, igdb_id: igdbPlatform.id })
      .select("id")
      .single();

    if (error || !newPlatform) {
      if (verbose) {
        console.log(`[Importer] Failed to create platform ${name}:`, error?.message);
      }
      continue;
    }

    platformIds.push(newPlatform.id);

    await supabase
      .from("platform_translations")
      .insert({ platform_id: newPlatform.id, language_code: "en", name });

    if (verbose) {
      console.log(`[Importer] Created platform: ${name} (slug: ${slug})`);
    }
  }

  if (verbose) {
    console.log(`[Importer] Platforms resolved: ${platformIds.length}`);
  }

  return platformIds;
}

/** Creates game_platforms associations; already-linked platforms are ignored. */
export async function linkPlatforms(gameId: string, platformIds: string[]): Promise<void> {
  if (platformIds.length === 0) return;

  const supabase = createScriptClient();
  const rows = platformIds.map((platformId) => ({ game_id: gameId, platform_id: platformId }));
  const { error } = await supabase.from("game_platforms").insert(rows);

  if (error && !error.message?.includes("duplicate")) {
    console.warn(`[Importer] Error linking platforms:`, error.message);
  }
}
