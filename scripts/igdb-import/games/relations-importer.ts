/** Versions (editions), DLC/extensions and similar games of an imported game. */

import { createScriptClient } from "../shared/supabase-client";
import { IGDBService } from "../../../src/lib/services/igdbService";
import type { IGDBGame } from "../../../src/types/igdb";
import {
  collectDlcExtensionIds,
  transformIgdbToDlcExtensionRow,
} from "../../../src/lib/utils/dlcExtensionUtils";
import { toGameVersionRows } from "../../../src/lib/utils/gameVersionRows";

/** Upserts rows one by one; returns how many succeeded. */
async function upsertEach<Row>(
  rows: Row[],
  upsert: (row: Row) => PromiseLike<{ error: { message: string } | null }>,
  onError: (row: Row, message: string, index: number) => void
): Promise<number> {
  let importedCount = 0;
  for (const [index, row] of rows.entries()) {
    const { error } = await upsert(row);
    if (!error) importedCount++;
    else onError(row, error.message, index);
  }
  return importedCount;
}

/** @returns Number of versions imported (or that would be, in dry-run). */
export async function importGameVersions(
  gameId: string,
  igdbId: number,
  verbose: boolean,
  dryRun: boolean = false
): Promise<number> {
  try {
    const versions = await IGDBService.getGameVersions(igdbId);

    if (versions.length === 0) {
      if (verbose) console.log(`[Importer] No versions found for IGDB ID: ${igdbId}`);
      return 0;
    }

    if (verbose) {
      console.log(`[Importer] Found ${versions.length} versions for IGDB ID: ${igdbId}`);
    }

    if (dryRun) {
      if (verbose) {
        console.log(`[Importer] Dry-run: Would import ${versions.length} versions`);
        for (const version of versions) {
          console.log(`[Importer]   - ${version.version_title || version.name}`);
        }
      }
      return versions.length;
    }

    const supabase = createScriptClient();
    const importedCount = await upsertEach(
      toGameVersionRows(gameId, versions),
      (row) => supabase.from("game_versions").upsert(row, { onConflict: "game_id,igdb_id" }),
      (row, message) => {
        if (verbose) {
          console.log(`[Importer] Error importing version ${row.version_title}:`, message);
        }
      }
    );

    if (verbose) console.log(`[Importer] Imported ${importedCount} versions for game`);
    return importedCount;
  } catch (error) {
    if (verbose) {
      console.error(`[Importer] Error importing versions for IGDB ID ${igdbId}:`, error);
    }
    return 0;
  }
}

/**
 * Imports the games listed in the dlcs/expansions/bundles fields.
 * @returns Number of DLC/extensions imported (or that would be, in dry-run).
 */
export async function importDlcExtensions(
  gameId: string,
  igdbGame: IGDBGame,
  verbose: boolean,
  dryRun: boolean = false
): Promise<number> {
  try {
    const taggedIds = collectDlcExtensionIds(igdbGame);

    if (taggedIds.length === 0) {
      if (verbose) console.log(`[Importer] No DLC/extensions found for game: ${igdbGame.name}`);
      return 0;
    }

    if (verbose) {
      console.log(`[Importer] Found ${taggedIds.length} DLC/extensions for game: ${igdbGame.name}`);
    }

    const igdbExtensions = await IGDBService.getDlcExtensions(taggedIds.map((t) => t.id));

    if (igdbExtensions.length === 0) {
      if (verbose) console.log(`[Importer] No DLC/extension details returned from IGDB`);
      return 0;
    }

    if (dryRun) {
      if (verbose) {
        console.log(`[Importer] Dry-run: Would import ${igdbExtensions.length} DLC/extensions`);
        for (const ext of igdbExtensions) {
          console.log(`[Importer]   - ${ext.name}`);
        }
      }
      return igdbExtensions.length;
    }

    const categoryById = new Map(taggedIds.map((t) => [t.id, t.sourceCategory]));
    const rows = igdbExtensions.map((ext, i) =>
      transformIgdbToDlcExtensionRow(ext, gameId, categoryById.get(ext.id) ?? "dlc", i)
    );

    const supabase = createScriptClient();
    const importedCount = await upsertEach(
      rows,
      (row) => supabase.from("game_dlc_extensions").upsert(row, { onConflict: "game_id,igdb_id" }),
      (_row, message, index) => {
        if (verbose) {
          console.log(
            `[Importer] Error importing DLC/extension ${igdbExtensions[index].name}:`,
            message
          );
        }
      }
    );

    if (verbose) console.log(`[Importer] Imported ${importedCount} DLC/extensions for game`);
    return importedCount;
  } catch (error) {
    if (verbose) {
      console.error(`[Importer] Error importing DLC/extensions for game ${igdbGame.name}:`, error);
    }
    return 0;
  }
}

/** Stores similar games by IGDB id, resolving the ones already imported locally. */
export async function importSimilarGames(
  gameId: string,
  igdbGame: IGDBGame,
  verbose: boolean
): Promise<void> {
  if (!igdbGame.similar_games || igdbGame.similar_games.length === 0) return;

  try {
    const supabase = createScriptClient();

    const { data: localGames } = await supabase
      .from("games")
      .select("id, igdb_id")
      .in("igdb_id", igdbGame.similar_games);

    const localIdByIgdbId = new Map(
      (localGames ?? [])
        .filter((g): g is typeof g & { igdb_id: number } => g.igdb_id !== null)
        .map((g) => [g.igdb_id, g.id])
    );

    const rows = igdbGame.similar_games.map((similarIgdbId, i) => ({
      game_id: gameId,
      similar_igdb_id: similarIgdbId,
      similar_game_id: localIdByIgdbId.get(similarIgdbId) ?? null,
      display_order: i,
    }));

    const { error } = await supabase
      .from("game_similar_games")
      .upsert(rows, { onConflict: "game_id,similar_igdb_id" });

    if (!verbose) return;
    if (error) console.error(`[Importer] Error importing similar games:`, error.message);
    else {
      console.log(
        `[Importer] Imported ${rows.length} similar games (${localIdByIgdbId.size} resolved locally)`
      );
    }
  } catch (error) {
    if (verbose) console.error(`[Importer] Error importing similar games:`, error);
  }
}
