/** Group moderation (`/api/admin/groups`): listing, suspension and deletion. */
import "server-only";
import { logger } from "@/lib/logger";
import { fetchUserEmails } from "@/lib/services/userEmailsServerService";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";
import type { AdminGroup } from "@/types/admin-groups";

// Table not yet in generated Supabase types (migration applied but types not regenerated)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedFrom = any;

interface AdminGroupRow {
  id: string;
  name: string;
  slug: string;
  visibility: "public" | "private";
  created_at: string;
  owner_id: string;
  group_members: Array<{ id: string }>;
  owner: { username: string | null } | null;
}

export interface AdminGroupListQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

export type AdminGroupListResult =
  | { status: "ok"; groups: AdminGroup[]; totalCount: number }
  | { status: "missing_table" }
  | { status: "failed" };

export type AdminGroupWriteResult = "done" | "not_found" | "failed";

export async function listAdminGroups(
  supabase: AdminGamesClient,
  query: AdminGroupListQuery
): Promise<AdminGroupListResult> {
  const offset = (query.page - 1) * query.limit;
  let request = supabase.from("groups" as UntypedFrom).select(
    `id, name, slug, visibility, created_at, owner_id,
         group_members(id),
         owner:profiles!groups_owner_id_fkey(username)`,
    { count: "exact" }
  );

  if (query.search?.trim()) request = request.ilike("name", `%${query.search.trim()}%`);

  const sortColumn = query.sortBy === "name" ? "name" : "created_at";
  const { data, error, count } = await request
    .order(sortColumn, { ascending: query.sortOrder === "asc" })
    .range(offset, offset + query.limit - 1);

  if (error) {
    if (error.code === "PGRST205") return { status: "missing_table" };
    logger.error("Error fetching admin groups", { error });
    return { status: "failed" };
  }

  const rows = (data ?? []) as unknown as AdminGroupRow[];
  const ownerEmails = await fetchUserEmails(rows.map((row) => row.owner_id));
  const groups: AdminGroup[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    visibility: row.visibility,
    membersCount: row.group_members?.length ?? 0,
    ownerName: row.owner?.username ?? null,
    ownerEmail: ownerEmails.get(row.owner_id) ?? null,
    createdAt: row.created_at,
  }));

  return { status: "ok", groups, totalCount: count ?? 0 };
}

async function groupExists(supabase: AdminGamesClient, groupId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("groups" as UntypedFrom)
    .select("id")
    .eq("id", groupId)
    .maybeSingle();
  return !error && !!data;
}

export async function setAdminGroupVisibility(
  supabase: AdminGamesClient,
  groupId: string,
  visibility: "public" | "private"
): Promise<AdminGroupWriteResult> {
  if (!(await groupExists(supabase, groupId))) return "not_found";

  const { error } = await supabase
    .from("groups" as UntypedFrom)
    .update({ visibility })
    .eq("id", groupId);
  if (error) {
    logger.error("Error updating group visibility", { error });
    return "failed";
  }
  return "done";
}

export async function deleteAdminGroup(
  supabase: AdminGamesClient,
  groupId: string
): Promise<AdminGroupWriteResult> {
  if (!(await groupExists(supabase, groupId))) return "not_found";

  const { error } = await supabase
    .from("groups" as UntypedFrom)
    .delete()
    .eq("id", groupId);
  if (error) {
    logger.error("Error deleting group", { error });
    return "failed";
  }
  return "done";
}
