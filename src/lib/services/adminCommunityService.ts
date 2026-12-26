/** Admin moderation of communities (`/api/admin/communities`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { fetchUserEmails } from "@/lib/services/userEmailsServerService";
import type { AdminCommunity } from "@/types/admin-communities";

// Table not yet in generated Supabase types (migration applied but types not regenerated)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedFrom = any;

interface AdminCommunityRow {
  id: string;
  name: string;
  slug: string;
  visibility: "public" | "private";
  created_at: string;
  owner_id: string;
  community_members: Array<{ id: string }>;
  owner: { username: string | null } | null;
}

export interface AdminCommunityQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

export type AdminCommunityListResult =
  | { status: "ok"; communities: AdminCommunity[]; totalCount: number }
  | { status: "table_missing" }
  | { status: "failed" };

export async function listAdminCommunities(
  supabase: SupabaseClient,
  { page, limit, search, sortBy, sortOrder }: AdminCommunityQuery
): Promise<AdminCommunityListResult> {
  const offset = (page - 1) * limit;
  let query = supabase.from("communities" as UntypedFrom).select(
    `id, name, slug, visibility, created_at, owner_id,
         community_members(id),
         owner:profiles!communities_owner_id_fkey(username)`,
    { count: "exact" }
  );
  if (search?.trim()) query = query.ilike("name", `%${search.trim()}%`);

  const sortColumn = sortBy === "name" ? "name" : "created_at";
  const { data, error, count } = await query
    .order(sortColumn, { ascending: sortOrder === "asc" })
    .range(offset, offset + limit - 1);

  if (error) {
    if (error.code === "PGRST205") return { status: "table_missing" };
    logger.error("Error fetching admin communities", { error });
    return { status: "failed" };
  }

  const rows = (data ?? []) as unknown as AdminCommunityRow[];
  const ownerEmails = await fetchUserEmails(rows.map((row) => row.owner_id));
  return {
    status: "ok",
    communities: rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      visibility: row.visibility,
      membersCount: row.community_members?.length ?? 0,
      ownerName: row.owner?.username ?? null,
      ownerEmail: ownerEmails.get(row.owner_id) ?? null,
      createdAt: row.created_at,
    })),
    totalCount: count ?? 0,
  };
}

export async function communityExists(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("communities" as UntypedFrom)
    .select("id")
    .eq("id", id)
    .maybeSingle();
  return !error && Boolean(data);
}

/** Suspending forces "private" (hidden from listings and search); restoring sets "public". */
export async function setCommunityVisibility(
  supabase: SupabaseClient,
  id: string,
  visibility: "public" | "private"
): Promise<boolean> {
  const { error } = await supabase
    .from("communities" as UntypedFrom)
    .update({ visibility })
    .eq("id", id);
  if (error) logger.error("Error updating community visibility", { error });
  return !error;
}

/** Members and posts are removed by cascade. */
export async function deleteAdminCommunity(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { error } = await supabase
    .from("communities" as UntypedFrom)
    .delete()
    .eq("id", id);
  if (error) logger.error("Error deleting community", { error });
  return !error;
}
