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

// company_translations is not in the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedClient = any;

export const companyTranslationsTable = (supabase: CompanyClient) =>
  (supabase as UntypedClient).from("company_translations");

/** Upserts the provided translations; a failure is logged and does not abort the save. */
export async function upsertCompanyTranslations(
  supabase: CompanyClient,
  companyId: string,
  translations: CompanyTranslationInput | undefined
): Promise<void> {
  if (!translations || translations.length === 0) return;
  const rows = translations.map((t) => ({
    company_id: companyId,
    language_code: t.language_code,
    description: t.description || null,
  }));
  const { error } = await companyTranslationsTable(supabase).upsert(rows, {
    onConflict: "company_id,language_code",
  });
  if (error) logger.error("Error upserting company translations", { error });
}

export async function countCompanyGames(supabase: CompanyClient, companyId: string) {
  return supabase
    .from("game_companies")
    .select("game_id", { count: "exact", head: true })
    .eq("company_id", companyId);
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
