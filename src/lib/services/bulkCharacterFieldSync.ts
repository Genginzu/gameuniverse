import "server-only";

import { IGDBService } from "./igdbService";
import { logger } from "@/lib/logger";
import type { BulkImportClient } from "@/lib/services/admin-bulk-import/gameFieldGaps";
import type { CharacterBulkField } from "@/lib/services/admin-bulk-import/characterFieldGaps";

/**
 * `success` with `value: null` means IGDB answered but has no value: the caller
 * records an attempt. A failed IGDB call or write is `success: false` so the
 * character stays in the missing list for a retry.
 */
export interface CharacterSyncResult {
  success: boolean;
  value?: string | null;
  error?: string;
}

/** Lightweight field-specific sync of one IGDB character. */
export async function syncCharacterField(
  supabase: BulkImportClient,
  characterId: string,
  igdbId: number,
  field: CharacterBulkField
): Promise<CharacterSyncResult> {
  try {
    switch (field) {
      case "image":
        return await syncImage(supabase, characterId, igdbId);
      default:
        return { success: false, error: `Unknown field: ${String(field)}` };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    logger.error("bulkCharacterFieldSync failed", { characterId, igdbId, field, error });
    return { success: false, error: message };
  }
}

async function fetchMugShotImageId(igdbId: number): Promise<string | null> {
  const res = await IGDBService.rawQuery(
    "characters",
    `fields mug_shot.image_id; where id = ${igdbId};`
  );
  if (!res.ok) throw new Error(`IGDB HTTP ${res.status}`);
  const rows = (await res.json()) as Array<{ mug_shot?: { image_id?: string } }>;
  return rows[0]?.mug_shot?.image_id ?? null;
}

async function syncImage(
  supabase: BulkImportClient,
  characterId: string,
  igdbId: number
): Promise<CharacterSyncResult> {
  const imageId = await fetchMugShotImageId(igdbId);
  if (!imageId) return { success: true, value: null };

  const imageUrl = IGDBService.buildImageUrl(imageId, "cover_big");
  const { error } = await supabase
    .from("characters")
    .update({ main_image: imageUrl })
    .eq("id", characterId)
    .is("main_image", null);
  if (error) return { success: false, error: `Failed to save the image: ${error.message}` };
  return { success: true, value: imageUrl };
}
