/**
 * Admin CRUD of franchises (`/api/admin/franchises`). IGDB keeps writing the
 * name and slug of IGDB franchises on sync; descriptions are admin-only.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import type {
  FranchiseFormData,
  franchiseQuerySchema,
} from "@/lib/validations/admin-franchise-form";
import type { AdminFranchise, AdminFranchiseListItem } from "@/types/admin-franchises";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

interface FranchiseRow {
  id: string;
  igdb_id: number | null;
  slug: string;
  name: string;
  game_franchises?: Array<{ count: number }>;
  franchise_translations?: Array<{ language_code: string; description: string | null }>;
}

const DETAIL_COLUMNS =
  "id, igdb_id, slug, name, franchise_translations(language_code, description)";

export async function listAdminFranchises(
  supabase: Client,
  query: z.infer<typeof franchiseQuerySchema>
): Promise<{ franchises: AdminFranchiseListItem[]; totalCount: number }> {
  const offset = (query.page - 1) * query.limit;
  let request = supabase
    .from("franchises")
    .select("id, igdb_id, slug, name, game_franchises(count)", { count: "exact" })
    .order(query.sort_by, { ascending: query.sort_order === "asc" })
    .range(offset, offset + query.limit - 1);
  if (query.search?.trim()) request = request.or(ilikeAnyFilter(["name", "slug"], query.search));
  const { data, error, count } = await request;
  if (error) throw new Error(`franchises: ${error.message}`);
  return {
    franchises: ((data ?? []) as FranchiseRow[]).map((row) => ({
      id: row.id,
      igdbId: row.igdb_id,
      slug: row.slug,
      name: row.name,
      gameCount: row.game_franchises?.[0]?.count ?? 0,
    })),
    totalCount: count ?? 0,
  };
}

function toAdminFranchise(row: FranchiseRow): AdminFranchise {
  return {
    id: row.id,
    igdbId: row.igdb_id,
    slug: row.slug,
    name: row.name,
    translations: (row.franchise_translations ?? []).map((translation) => ({
      language_code: translation.language_code,
      description: translation.description ?? "",
    })),
  };
}

export async function getAdminFranchise(
  supabase: Client,
  id: string
): Promise<AdminFranchise | null> {
  const { data, error } = await supabase
    .from("franchises")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`franchises: ${error.message}`);
  return data ? toAdminFranchise(data as FranchiseRow) : null;
}

async function saveDescriptions(supabase: Client, franchiseId: string, form: FranchiseFormData) {
  const rows = form.translations.map((translation) => ({
    franchise_id: franchiseId,
    language_code: translation.language_code,
    description: translation.description?.trim() || null,
  }));
  if (rows.length === 0) return;
  const { error } = await supabase.from("franchise_translations").upsert(rows, {
    onConflict: "franchise_id,language_code",
  });
  if (error) throw new Error(`franchise_translations: ${error.message}`);
}

/**
 * `franchises.slug` has no UNIQUE constraint: IGDB syncs upsert franchises by
 * igdb_id and must not fail on a slug an admin already took, so the admin
 * checks the slug itself.
 */
async function isSlugTaken(supabase: Client, slug: string, excludeId?: string): Promise<boolean> {
  let request = supabase.from("franchises").select("id").eq("slug", slug).limit(1);
  if (excludeId) request = request.neq("id", excludeId);
  const { data, error } = await request;
  if (error) throw new Error(`franchises: ${error.message}`);
  return (data ?? []).length > 0;
}

/** Inserts or updates a franchise; returns null when another franchise uses the slug. */
export async function saveAdminFranchise(
  supabase: Client,
  form: FranchiseFormData,
  id?: string
): Promise<AdminFranchise | null> {
  if (await isSlugTaken(supabase, form.slug, id)) return null;
  const values = { name: form.name.trim(), slug: form.slug, updated_at: new Date().toISOString() };
  const request = id
    ? supabase.from("franchises").update(values).eq("id", id)
    : supabase.from("franchises").insert(values);
  const { data, error } = await request.select("id").single();
  if (error) throw new Error(`franchises: ${error.message}`);
  const franchiseId = (data as { id: string }).id;
  await saveDescriptions(supabase, franchiseId, form);
  return getAdminFranchise(supabase, franchiseId);
}

export async function deleteAdminFranchise(supabase: Client, id: string): Promise<void> {
  const { error } = await supabase.from("franchises").delete().eq("id", id);
  if (error) throw new Error(`franchises: ${error.message}`);
}
