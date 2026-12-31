/** Admin read, update and delete of one platform (`/api/admin/platforms/[slug]`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import {
  PLATFORM_DETAIL_COLUMNS,
  type PlatformRow,
  type PlatformWriteFailure,
  toAdminPlatform,
  toTranslationRows,
} from "@/lib/services/adminPlatformService";
import {
  hasTranslationName,
  type PlatformUpdateData,
} from "@/lib/validations/admin-platform-form";
import type { AdminPlatform } from "@/types/admin-platforms";

type Client = SupabaseClient<Database>;

export type PlatformUpdateInput = PlatformUpdateData;

async function countPlatformGames(supabase: Client, platformId: string) {
  return supabase
    .from("game_platforms")
    .select("game_id", { count: "exact", head: true })
    .eq("platform_id", platformId);
}

export async function getAdminPlatform(
  supabase: Client,
  slug: string
): Promise<AdminPlatform | null> {
  const { data: platform, error } = await supabase
    .from("platforms")
    .select(PLATFORM_DETAIL_COLUMNS)
    .eq("slug", slug)
    .single();
  if (error || !platform) return null;

  const { count: gameCount, error: countError } = await countPlatformGames(supabase, platform.id);
  if (countError) logger.error("Error counting platform games", { error: countError });
  return toAdminPlatform(platform as PlatformRow, gameCount || 0);
}

async function findPlatformId(supabase: Client, slug: string) {
  const { data: existing, error } = await supabase
    .from("platforms")
    .select("id")
    .eq("slug", slug)
    .single();
  return error || !existing ? null : existing.id;
}

async function updatePlatformRow(
  supabase: Client,
  platformId: string,
  slug: string,
  input: PlatformUpdateInput
): Promise<PlatformWriteFailure | null> {
  const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.slug && input.slug !== slug) updateFields.slug = input.slug;
  if (input.iconUrl !== undefined) updateFields.icon_url = input.iconUrl || null;

  const { error } = await supabase
    .from("platforms")
    .update(updateFields as Record<string, never>)
    .eq("id", platformId);
  if (!error) return null;
  if (error.code === "23505") return { status: "conflict" };
  logger.error("Error updating platform", { error });
  return { status: "failed", message: "Failed to update platform" };
}

/** Upserts the named translations and removes the languages whose name was cleared. */
async function syncTranslations(
  supabase: Client,
  platformId: string,
  input: PlatformUpdateInput
): Promise<string | null> {
  const { error: upsertError } = await supabase
    .from("platform_translations")
    .upsert(toTranslationRows(platformId, input.translations), {
      onConflict: "platform_id,language_code",
    });
  if (upsertError) {
    logger.error("Error upserting platform translations", { error: upsertError });
    return "Failed to update platform translations";
  }

  const clearedLanguages = input.translations
    .filter((t) => !hasTranslationName(t))
    .map((t) => t.language_code);
  if (clearedLanguages.length === 0) return null;
  const { error: deleteError } = await supabase
    .from("platform_translations")
    .delete()
    .eq("platform_id", platformId)
    .in("language_code", clearedLanguages);
  if (deleteError) {
    logger.error("Error removing platform translations", { error: deleteError });
    return "Failed to remove platform translations";
  }
  return null;
}

export async function updateAdminPlatform(
  supabase: Client,
  slug: string,
  input: PlatformUpdateInput
): Promise<{ status: "updated"; platform: AdminPlatform } | PlatformWriteFailure> {
  const platformId = await findPlatformId(supabase, slug);
  if (!platformId) return { status: "not_found" };

  const updateFailure = await updatePlatformRow(supabase, platformId, slug, input);
  if (updateFailure) return updateFailure;

  const translationFailure = await syncTranslations(supabase, platformId, input);
  if (translationFailure) return { status: "failed", message: translationFailure };

  const { data: updated, error: fetchError } = await supabase
    .from("platforms")
    .select(PLATFORM_DETAIL_COLUMNS)
    .eq("id", platformId)
    .single();
  if (fetchError || !updated) {
    return { status: "failed", message: "Failed to fetch updated platform" };
  }

  const { count: gameCount } = await countPlatformGames(supabase, platformId);
  return { status: "updated", platform: toAdminPlatform(updated as PlatformRow, gameCount || 0) };
}

export type PlatformDeleteResult =
  | { status: "deleted" }
  | { status: "in_use"; usageCount: number }
  | Exclude<PlatformWriteFailure, { status: "conflict" }>;

/**
 * Deletes a platform; `force` allows it while games still use it. A single
 * DELETE keeps it atomic: `platform_translations` and `game_platforms` follow
 * through their `ON DELETE CASCADE` foreign keys.
 */
export async function deleteAdminPlatform(
  supabase: Client,
  slug: string,
  force: boolean
): Promise<PlatformDeleteResult> {
  const platformId = await findPlatformId(supabase, slug);
  if (!platformId) return { status: "not_found" };

  const { count: usageCount, error: usageError } = await countPlatformGames(supabase, platformId);
  if (usageError) {
    logger.error("Error checking platform usage", { error: usageError });
    return { status: "failed", message: "Failed to check platform usage" };
  }

  const gameCount = usageCount || 0;
  if (gameCount > 0 && !force) return { status: "in_use", usageCount: gameCount };

  const { error: deleteError } = await supabase.from("platforms").delete().eq("id", platformId);
  if (deleteError) {
    logger.error("Error deleting platform", { error: deleteError });
    return { status: "failed", message: "Failed to delete platform" };
  }
  return { status: "deleted" };
}
