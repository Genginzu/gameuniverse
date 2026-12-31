/** Row helpers shared by the admin company services: columns, values, translations, usage. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

export type CompanyClient = SupabaseClient<Database>;

export type CompanyTranslationInput = Array<{ language_code: string; description?: string }>;

export const COMPANY_COLUMNS =
  "id, name, slug, website_url, logo_url, founded_year, headquarters, company_type, is_active";

export const normalizeTranslations = (
  translations: Array<{ language_code: string; description?: string | null }>
) =>
  translations.map((t) => ({ language_code: t.language_code, description: t.description || "" }));

export const companyTranslationsTable = (supabase: CompanyClient) =>
  supabase.from("company_translations");

/** Upserts the provided translations. Returns false (and logs) when the write fails. */
export async function upsertCompanyTranslations(
  supabase: CompanyClient,
  companyId: string,
  translations: CompanyTranslationInput | undefined
): Promise<boolean> {
  if (!translations || translations.length === 0) return true;
  const rows = translations.map((t) => ({
    company_id: companyId,
    language_code: t.language_code,
    description: t.description || null,
  }));
  const { error } = await companyTranslationsTable(supabase).upsert(rows, {
    onConflict: "company_id,language_code",
  });
  if (error) logger.error("Error upserting company translations", { error });
  return !error;
}

/** Distinct games per company: a game the company both developed and published counts once. */
export async function countGamesByCompany(
  supabase: CompanyClient,
  companyIds: string[]
): Promise<{ counts: Record<string, number>; error: unknown }> {
  const counts: Record<string, number> = {};
  if (companyIds.length === 0) return { counts, error: null };
  const { data, error } = await supabase.rpc("company_game_counts", {
    p_company_ids: companyIds,
  });
  for (const row of data ?? []) counts[row.company_id] = Number(row.game_count);
  return { counts, error };
}

export async function countCompanyGames(supabase: CompanyClient, companyId: string) {
  const { counts, error } = await countGamesByCompany(supabase, [companyId]);
  return { count: counts[companyId] ?? 0, error };
}

export function companyValues(form: {
  name: string;
  company_type: string;
  website_url?: string | null;
  logo_url?: string | null;
  founded_year?: unknown;
  headquarters?: string | null;
}) {
  return {
    name: form.name,
    company_type: form.company_type,
    website_url: form.website_url || null,
    logo_url: form.logo_url || null,
    founded_year: typeof form.founded_year === "number" ? form.founded_year : null,
    headquarters: form.headquarters || null,
  };
}
