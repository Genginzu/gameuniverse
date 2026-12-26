/** Admin CRUD of rating systems (`/api/admin/age-classifications`). */

import "server-only";

import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import type {
  RatingSystemFormData,
  RatingSystemQueryParams,
} from "@/lib/validations/admin-rating-system-form";

import { type AgeClassificationClient as Client, type Failed, failed } from "./result";

const SYSTEM_COLUMNS = "id, code, name, description, country_codes, website_url";

interface RatingSystemRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  country_codes: string[] | null;
  website_url: string | null;
}

function withCounts(system: RatingSystemRow, ratingsCount: number, descriptorsCount: number) {
  return {
    id: system.id,
    code: system.code,
    name: system.name,
    description: system.description,
    country_codes: system.country_codes || [],
    website_url: system.website_url,
    ratingsCount,
    descriptorsCount,
  };
}

export type AdminRatingSystem = ReturnType<typeof withCounts>;

function toRow(form: RatingSystemFormData) {
  return {
    code: form.code,
    name: form.name,
    description: form.description || null,
    country_codes: form.country_codes || [],
    website_url: form.website_url || null,
  };
}

export async function ratingSystemExists(supabase: Client, id: string): Promise<boolean> {
  const { data, error } = await supabase.from("rating_systems").select("id").eq("id", id).single();
  return !error && Boolean(data);
}

function tally(rows: Array<{ rating_system_id: string | null }> | null) {
  const counts = new Map<string, number>();
  for (const row of rows || []) {
    if (!row.rating_system_id) continue;
    counts.set(row.rating_system_id, (counts.get(row.rating_system_id) || 0) + 1);
  }
  return counts;
}

async function countChildrenBySystem(supabase: Client, systemIds: string[]) {
  if (systemIds.length === 0) return { ratings: new Map(), descriptors: new Map() };
  const [{ data: ratingRows }, { data: descriptorRows }] = await Promise.all([
    supabase.from("ratings").select("rating_system_id").in("rating_system_id", systemIds),
    supabase
      .from("content_descriptors")
      .select("rating_system_id")
      .in("rating_system_id", systemIds),
  ]);
  return { ratings: tally(ratingRows), descriptors: tally(descriptorRows) };
}

export async function countSystemChildren(supabase: Client, systemId: string) {
  const [ratingsResult, descriptorsResult] = await Promise.all([
    supabase
      .from("ratings")
      .select("id", { count: "exact", head: true })
      .eq("rating_system_id", systemId),
    supabase
      .from("content_descriptors")
      .select("id", { count: "exact", head: true })
      .eq("rating_system_id", systemId),
  ]);
  return {
    ratingsCount: ratingsResult.count || 0,
    descriptorsCount: descriptorsResult.count || 0,
  };
}

export async function listAdminRatingSystems(
  supabase: Client,
  listQuery: RatingSystemQueryParams
): Promise<{ status: "ok"; ratingSystems: AdminRatingSystem[]; totalCount: number } | Failed> {
  const { page, limit, search, sort_by, sort_order } = listQuery;
  const offset = (page - 1) * limit;
  const searchFilter = search?.trim() ? ilikeAnyFilter(["code", "name"], search) : null;

  let countQuery = supabase.from("rating_systems").select("id", { count: "exact", head: true });
  if (searchFilter) countQuery = countQuery.or(searchFilter);
  const { count: totalCount, error: countError } = await countQuery;
  if (countError) {
    logger.error("Error counting rating systems", { error: countError });
    return failed("Failed to count rating systems");
  }

  let query = supabase.from("rating_systems").select(SYSTEM_COLUMNS);
  if (searchFilter) query = query.or(searchFilter);
  const { data: systems, error } = await query
    .order(sort_by, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching rating systems", { error });
    return failed("Failed to fetch rating systems");
  }

  const rows = (systems || []) as RatingSystemRow[];
  const counts = await countChildrenBySystem(
    supabase,
    rows.map((system) => system.id)
  );
  return {
    status: "ok",
    ratingSystems: rows.map((system) =>
      withCounts(system, counts.ratings.get(system.id) || 0, counts.descriptors.get(system.id) || 0)
    ),
    totalCount: totalCount || 0,
  };
}

export async function createAdminRatingSystem(
  supabase: Client,
  form: RatingSystemFormData
): Promise<{ status: "ok"; ratingSystem: AdminRatingSystem } | { status: "conflict" } | Failed> {
  const { data, error } = await supabase
    .from("rating_systems")
    .insert([toRow(form)])
    .select(SYSTEM_COLUMNS)
    .single();
  if (error?.code === "23505") return { status: "conflict" };
  if (error) {
    logger.error("Error creating rating system", { error });
    return failed("Failed to create rating system");
  }
  return { status: "ok", ratingSystem: withCounts(data as RatingSystemRow, 0, 0) };
}

export async function getAdminRatingSystem(
  supabase: Client,
  id: string
): Promise<AdminRatingSystem | null> {
  const { data: system, error } = await supabase
    .from("rating_systems")
    .select(SYSTEM_COLUMNS)
    .eq("id", id)
    .single();
  if (error || !system) return null;
  const { ratingsCount, descriptorsCount } = await countSystemChildren(supabase, system.id);
  return withCounts(system as RatingSystemRow, ratingsCount, descriptorsCount);
}

export async function updateAdminRatingSystem(
  supabase: Client,
  id: string,
  form: RatingSystemFormData
): Promise<
  | { status: "ok"; ratingSystem: AdminRatingSystem }
  | { status: "not_found" }
  | { status: "conflict" }
  | Failed
> {
  if (!(await ratingSystemExists(supabase, id))) return { status: "not_found" };

  const { data: duplicate, error: dupError } = await supabase
    .from("rating_systems")
    .select("id")
    .eq("code", form.code)
    .neq("id", id)
    .maybeSingle();
  if (dupError) {
    logger.error("Error checking duplicate code", { error: dupError });
    return failed("Failed to check for duplicates");
  }
  if (duplicate) return { status: "conflict" };

  const { data: updated, error: updateError } = await supabase
    .from("rating_systems")
    .update(toRow(form))
    .eq("id", id)
    .select(SYSTEM_COLUMNS)
    .single();
  if (updateError || !updated) {
    logger.error("Error updating rating system", { error: updateError });
    return failed("Failed to update rating system");
  }

  const { ratingsCount, descriptorsCount } = await countSystemChildren(supabase, id);
  return {
    status: "ok",
    ratingSystem: withCounts(updated as RatingSystemRow, ratingsCount, descriptorsCount),
  };
}

export async function deleteAdminRatingSystem(
  supabase: Client,
  id: string
): Promise<Failed | null> {
  const { error } = await supabase.from("rating_systems").delete().eq("id", id);
  if (!error) return null;
  logger.error("Error deleting rating system", { error });
  return failed("Failed to delete rating system");
}
