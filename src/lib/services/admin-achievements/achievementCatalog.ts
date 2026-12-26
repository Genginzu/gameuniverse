/** Admin CRUD of the achievement catalog (`/api/admin/achievements`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import type {
  AchievementFormData,
  AchievementQueryParams,
} from "@/lib/validations/admin-achievement-form";
import type { AdminAchievement } from "@/types/admin-achievements";

type Client = SupabaseClient<Database>;

interface AchievementRow {
  id: string;
  key: string;
  category: string;
  tier: string;
  threshold: number;
  xp_value: number;
  icon: string;
  name_fr: string;
  name_en: string;
  description_fr: string;
  description_en: string;
  sort_order: number;
}

const ACHIEVEMENT_COLUMNS =
  "id, key, category, tier, threshold, xp_value, icon, name_fr, name_en, description_fr, description_en, sort_order";

const UNIQUE_VIOLATION = "23505";

function toAdminAchievement(row: AchievementRow): AdminAchievement {
  return {
    id: row.id,
    key: row.key,
    category: row.category as AdminAchievement["category"],
    tier: row.tier as AdminAchievement["tier"],
    threshold: row.threshold,
    xpValue: row.xp_value,
    icon: row.icon,
    nameFr: row.name_fr,
    nameEn: row.name_en,
    descriptionFr: row.description_fr,
    descriptionEn: row.description_en,
    sortOrder: row.sort_order,
  };
}

function toRow(data: AchievementFormData) {
  return {
    key: data.key,
    category: data.category,
    tier: data.tier,
    threshold: data.threshold,
    xp_value: data.xpValue,
    icon: data.icon,
    name_fr: data.nameFr,
    name_en: data.nameEn,
    description_fr: data.descriptionFr,
    description_en: data.descriptionEn,
    sort_order: data.sortOrder,
  };
}

export async function listAdminAchievements(supabase: Client, query: AchievementQueryParams) {
  const { page, limit, search, sort_by, sort_order, locale } = query;
  const offset = (page - 1) * limit;
  const nameColumn = locale === "en" ? "name_en" : "name_fr";
  const searchFilter = search?.trim() ? ilikeAnyFilter(["key", nameColumn], search) : null;

  let countQuery = supabase
    .from("achievement_catalog")
    .select("id", { count: "exact", head: true });
  if (searchFilter) countQuery = countQuery.or(searchFilter);
  const { count: totalCount, error: countError } = await countQuery;
  if (countError) {
    logger.error("Error counting achievements", { error: countError });
    throw countError;
  }

  const sortColumn = sort_by === "name" ? nameColumn : sort_by;
  let dataQuery = supabase.from("achievement_catalog").select(ACHIEVEMENT_COLUMNS);
  if (searchFilter) dataQuery = dataQuery.or(searchFilter);
  const { data: rows, error: dataError } = await dataQuery
    .order(sortColumn, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (dataError) {
    logger.error("Error fetching achievements", { error: dataError });
    throw dataError;
  }

  return {
    achievements: ((rows || []) as AchievementRow[]).map(toAdminAchievement),
    totalCount: totalCount || 0,
  };
}

export async function getAdminAchievement(
  supabase: Client,
  id: string
): Promise<AdminAchievement | null> {
  const { data: row, error } = await supabase
    .from("achievement_catalog")
    .select(ACHIEVEMENT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    logger.error("Error fetching achievement by id", { error, id });
    throw error;
  }
  return row ? toAdminAchievement(row as AchievementRow) : null;
}

/** Returns null when the key is already taken. */
export async function createAdminAchievement(
  supabase: Client,
  data: AchievementFormData
): Promise<AdminAchievement | null> {
  const { data: existing } = await supabase
    .from("achievement_catalog")
    .select("id")
    .eq("key", data.key)
    .maybeSingle();
  if (existing) return null;

  const { data: created, error } = await supabase
    .from("achievement_catalog")
    .insert(toRow(data))
    .select(ACHIEVEMENT_COLUMNS)
    .single();
  if (error?.code === UNIQUE_VIOLATION) return null;
  if (error) {
    logger.error("Error creating achievement", { error });
    throw error;
  }
  return toAdminAchievement(created as AchievementRow);
}

export type AchievementUpdateResult =
  | { status: "ok"; achievement: AdminAchievement }
  | { status: "not_found" }
  | { status: "conflict" };

export async function updateAdminAchievement(
  supabase: Client,
  id: string,
  data: AchievementFormData
): Promise<AchievementUpdateResult> {
  const { data: existing, error: fetchError } = await supabase
    .from("achievement_catalog")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (fetchError) {
    logger.error("Error checking achievement existence", { error: fetchError, id });
    throw fetchError;
  }
  if (!existing) return { status: "not_found" };

  const { data: duplicate } = await supabase
    .from("achievement_catalog")
    .select("id")
    .eq("key", data.key)
    .neq("id", id)
    .maybeSingle();
  if (duplicate) return { status: "conflict" };

  const { data: updated, error } = await supabase
    .from("achievement_catalog")
    .update(toRow(data))
    .eq("id", id)
    .select(ACHIEVEMENT_COLUMNS)
    .single();
  if (error?.code === UNIQUE_VIOLATION) return { status: "conflict" };
  if (error) {
    logger.error("Error updating achievement", { error, id });
    throw error;
  }
  return { status: "ok", achievement: toAdminAchievement(updated as AchievementRow) };
}

export async function findAchievementKey(
  supabase: Client,
  id: string,
  failureMessage: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("achievement_catalog")
    .select("key")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    logger.error(failureMessage, { error, id });
    throw error;
  }
  return data?.key ?? null;
}

export async function countAchievementUsage(
  supabase: Client,
  key: string,
  id: string
): Promise<number> {
  const { count, error } = await supabase
    .from("player_achievements")
    .select("*", { count: "exact", head: true })
    .eq("achievement_key", key);
  if (error) {
    logger.error("Error counting achievement usage", { error, id });
    throw error;
  }
  return count ?? 0;
}

export async function deleteAdminAchievement(supabase: Client, id: string): Promise<void> {
  const { error } = await supabase.from("achievement_catalog").delete().eq("id", id);
  if (error) {
    logger.error("Error deleting achievement", { error, id });
    throw error;
  }
}
