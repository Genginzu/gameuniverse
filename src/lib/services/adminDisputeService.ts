/**
 * Coaching disputes (`/api/admin/disputes`): admin listing and moderation run
 * on the service-role client, user reports on the cookie client. RLS only
 * accepts a report about a session the reporter took part in.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "@/lib/logger";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

export type DisputeAction = "resolve" | "dismiss" | "investigate";

interface DisputeRow {
  id: string;
  session_id: string;
  reason: string;
  description: string | null;
  status: string;
  admin_notes: unknown;
  created_at: string;
  resolved_at: string | null;
  reporter: { username: string | null; avatar_url: string | null } | null;
  reported: { username: string | null; avatar_url: string | null } | null;
}

const DISPUTE_COLUMNS =
  "id, session_id, reason, description, status, admin_notes, created_at, resolved_at, reporter:reporter_id(username, avatar_url), reported:reported_id(username, avatar_url)";

const STATUS_BY_ACTION: Record<DisputeAction, string> = {
  resolve: "resolved",
  dismiss: "dismissed",
  investigate: "investigating",
};

function toDispute(row: DisputeRow) {
  return {
    id: row.id,
    sessionId: row.session_id,
    reason: row.reason,
    description: row.description,
    status: row.status,
    adminNotes: row.admin_notes,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    reporter: { username: row.reporter?.username, avatarUrl: row.reporter?.avatar_url },
    reported: { username: row.reported?.username, avatarUrl: row.reported?.avatar_url },
  };
}

export async function listAdminDisputes(supabase: Client, status: string) {
  let query = supabase.from("coaching_disputes").select(DISPUTE_COLUMNS);
  if (status !== "all") query = query.eq("status", status);

  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) {
    logger.error("Error fetching disputes", { error });
    return null;
  }
  return ((data ?? []) as unknown as DisputeRow[]).map(toDispute);
}

export async function updateDisputeStatus(
  supabase: Client,
  input: { id: string; action: DisputeAction; adminNotes: unknown; adminId: string }
): Promise<"updated" | "not_found" | "failed"> {
  const updates: Record<string, unknown> = { status: STATUS_BY_ACTION[input.action] };
  if (input.adminNotes) updates.admin_notes = input.adminNotes;
  if (input.action === "resolve" || input.action === "dismiss") {
    updates.resolved_by = input.adminId;
    updates.resolved_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("coaching_disputes")
    .update(updates)
    .eq("id", input.id)
    .select("id");
  if (error) {
    logger.error("Error updating dispute", { error });
    return "failed";
  }
  return data?.length ? "updated" : "not_found";
}

export type CreateDisputeResult =
  { status: "created"; dispute: { id: string } } | { status: "forbidden" } | { status: "failed" };

export async function createDispute(
  supabase: Client,
  input: {
    sessionId: unknown;
    reporterId: string;
    reportedId: unknown;
    reason: unknown;
    description: unknown;
  }
): Promise<CreateDisputeResult> {
  const { data, error } = await supabase
    .from("coaching_disputes")
    .insert({
      session_id: input.sessionId,
      reporter_id: input.reporterId,
      reported_id: input.reportedId,
      reason: input.reason,
      description: input.description || null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "42501") return { status: "forbidden" };
    logger.error("Error creating dispute", { error });
    return { status: "failed" };
  }
  return { status: "created", dispute: data as { id: string } };
}
