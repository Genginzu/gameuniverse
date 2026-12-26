/** Admin CRUD of supported languages (`/api/admin/languages`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import type {
  LanguageFormData,
  LanguageQueryParams,
} from "@/lib/validations/admin-language-form";

type Client = SupabaseClient<Database>;
type LanguageInput = Omit<LanguageFormData, "code">;

const LANGUAGE_COLUMNS = "code, name, native_name";

export type LanguageListResult =
  | { ok: true; languages: unknown[]; totalCount: number }
  | { ok: false; message: string };

export async function listAdminLanguages(
  supabase: Client,
  listQuery: LanguageQueryParams
): Promise<LanguageListResult> {
  const { page, limit, search, sort_by, sort_order } = listQuery;
  const offset = (page - 1) * limit;

  let countQuery = supabase
    .from("supported_languages")
    .select("code", { count: "exact", head: true });
  if (search?.trim()) countQuery = countQuery.or(ilikeAnyFilter(["code", "name"], search));
  const { count: totalCount, error: countError } = await countQuery;
  if (countError) {
    logger.error("Error counting languages", { error: countError });
    return { ok: false, message: "Failed to count languages" };
  }

  let query = supabase.from("supported_languages").select(LANGUAGE_COLUMNS);
  if (search?.trim()) query = query.or(ilikeAnyFilter(["code", "name"], search));
  const { data: languages, error } = await query
    .order(sort_by, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching languages", { error });
    return { ok: false, message: "Failed to fetch languages" };
  }

  return { ok: true, languages: languages || [], totalCount: totalCount || 0 };
}

export type LanguageCreateResult =
  | { status: "created"; language: unknown }
  | { status: "conflict" }
  | { status: "failed" };

export async function createAdminLanguage(
  supabase: Client,
  input: LanguageFormData
): Promise<LanguageCreateResult> {
  const { code, name, native_name } = input;
  const { data: language, error } = await supabase
    .from("supported_languages")
    .insert([{ code, name, native_name: native_name ?? "" }])
    .select(LANGUAGE_COLUMNS)
    .single();
  if (!error) return { status: "created", language };
  if (error.code === "23505") return { status: "conflict" };
  logger.error("Error creating language", { error });
  return { status: "failed" };
}

export async function getAdminLanguage(supabase: Client, code: string) {
  const { data: language, error } = await supabase
    .from("supported_languages")
    .select(LANGUAGE_COLUMNS)
    .eq("code", code)
    .single();
  return error || !language ? null : language;
}

async function languageExists(supabase: Client, code: string, columns: string) {
  const { data: existing, error } = await supabase
    .from("supported_languages")
    .select(columns)
    .eq("code", code)
    .single();
  return !error && !!existing;
}

export type LanguageUpdateResult =
  | { status: "updated"; language: unknown }
  | { status: "not_found" }
  | { status: "failed" };

export async function updateAdminLanguage(
  supabase: Client,
  code: string,
  input: LanguageInput
): Promise<LanguageUpdateResult> {
  if (!(await languageExists(supabase, code, "code"))) return { status: "not_found" };
  const { data: language, error } = await supabase
    .from("supported_languages")
    .update({ name: input.name, native_name: input.native_name ?? "" })
    .eq("code", code)
    .select(LANGUAGE_COLUMNS)
    .single();
  if (error) {
    logger.error("Error updating language", { error });
    return { status: "failed" };
  }
  return { status: "updated", language };
}

export type LanguageDeleteResult =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "in_use"; usageCount: number }
  | { status: "failed"; message: string };

async function clearLanguageReferences(supabase: Client, code: string) {
  const { error } = await supabase.from("game_languages").delete().eq("language_code", code);
  if (error) logger.error("Error cleaning up game_languages", { error });
  return !error;
}

/** Deletes a language; `force` first removes its game_languages references. */
export async function deleteAdminLanguage(
  supabase: Client,
  code: string,
  force: boolean
): Promise<LanguageDeleteResult> {
  if (!(await languageExists(supabase, code, LANGUAGE_COLUMNS))) return { status: "not_found" };

  const { count: usageCount, error: usageError } = await supabase
    .from("game_languages")
    .select("game_id", { count: "exact", head: true })
    .eq("language_code", code);
  if (usageError) {
    logger.error("Error checking language usage", { error: usageError });
    return { status: "failed", message: "Failed to check language usage" };
  }

  const gameCount = usageCount || 0;
  if (gameCount > 0 && !force) return { status: "in_use", usageCount: gameCount };
  if (gameCount > 0 && !(await clearLanguageReferences(supabase, code))) {
    return { status: "failed", message: "Failed to remove language references from games" };
  }

  const { error: deleteError } = await supabase
    .from("supported_languages")
    .delete()
    .eq("code", code);
  if (deleteError) {
    logger.error("Error deleting language", { error: deleteError });
    return { status: "failed", message: "Failed to delete language" };
  }
  return { status: "deleted" };
}
