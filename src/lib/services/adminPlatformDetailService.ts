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
} from "@/lib/services/adminPlatformService";
import type { PlatformTranslationData } from "@/lib/validations/admin-platform-form";
import type { AdminPlatform } from "@/types/admin-platforms";

type Client = SupabaseClient<Database>;

export interface PlatformUpdateInput {
  slug?: string;
  iconUrl?: string;
  translations: PlatformTranslationData[];
}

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

async function findPlatformId(supabase: Client, slug: string, withSlug: boolean) {
  const platforms = supabase.from("platforms");
  const request = withSlug ? platforms.select("id, slug") : platforms.select("id");
  const { data: existing, error } = await request.eq("slug", slug).single();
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

export async function updateAdminPlatform(
  supabase: Client,
  slug: string,
  input: PlatformUpdateInput
): Promise<{ status: "updated"; platform: AdminPlatform } | PlatformWriteFailure> {
  const platformId = await findPlatformId(supabase, slug, false);
  if (!platformId) return { status: "not_found" };

  const updateFailure = await updatePlatformRow(supabase, platformId, slug, input);
  if (updateFailure) return updateFailure;

  const translationRows = input.translations.map((t) => ({
    platform_id: platformId,
    language_code: t.language_code,
    name: t.name,
    abbreviation: t.abbreviation || null,
  }));
  const { error: upsertError } = await supabase
    .from("platform_translations")
    .upsert(translationRows, { onConflict: "platform_id,language_code" });
  if (upsertError) {
    logger.error("Error upserting platform translations", { error: upsertError });
    return { status: "failed", message: "Failed to update platform translations" };
  }

  const { data: updated, error: fetchError } = await supabase
    .from("platforms")
    .select(PLATFORM_DETAIL_COLUMNS)
    .eq("slug", input.slug || slug)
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

async function deletePlatformRows(supabase: Client, platformId: string, gameCount: number) {
  if (gameCount > 0) {
    const { error } = await supabase.from("game_platforms").delete().eq("platform_id", platformId);
    if (error) {
      logger.error("Error cleaning up game_platforms", { error });
      return "Failed to remove platform references from games";
    }
  }
  const { error: translationError } = await supabase
    .from("platform_translations")
    .delete()
    .eq("platform_id", platformId);
  if (translationError) {
    logger.error("Error deleting platform translations", { error: translationError });
    return "Failed to delete platform translations";
  }
  const { error: deleteError } = await supabase.from("platforms").delete().eq("id", platformId);
  if (deleteError) {
    logger.error("Error deleting platform", { error: deleteError });
    return "Failed to delete platform";
  }
  return null;
}

/** Deletes a platform and its translations; `force` first removes its game links. */
export async function deleteAdminPlatform(
  supabase: Client,
  slug: string,
  force: boolean
): Promise<PlatformDeleteResult> {
  const platformId = await findPlatformId(supabase, slug, true);
  if (!platformId) return { status: "not_found" };

  const { count: usageCount, error: usageError } = await countPlatformGames(supabase, platformId);
  if (usageError) {
    logger.error("Error checking platform usage", { error: usageError });
    return { status: "failed", message: "Failed to check platform usage" };
  }

  const gameCount = usageCount || 0;
  if (gameCount > 0 && !force) return { status: "in_use", usageCount: gameCount };

  const failure = await deletePlatformRows(supabase, platformId, gameCount);
  return failure ? { status: "failed", message: failure } : { status: "deleted" };
}
