/** Admin list and creation of companies (`/api/admin/companies`). */

import "server-only";

import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import type { CompanyFormData, CompanyQueryParams } from "@/lib/validations/admin-company-form";

import {
  COMPANY_COLUMNS,
  type CompanyClient as Client,
  companyValues,
  countGamesByCompany,
  normalizeTranslations,
  upsertCompanyTranslations,
} from "./companyRows";

interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  website_url: string | null;
  logo_url: string | null;
  founded_year: number | null;
  headquarters: string | null;
  company_type: string;
  is_active: boolean;
  company_translations: Array<{ language_code: string; description: string | null }> | null;
}

function toListItem(c: CompanyRow, gameCount: number) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    website_url: c.website_url,
    logo_url: c.logo_url,
    founded_year: c.founded_year,
    headquarters: c.headquarters,
    company_type: c.company_type,
    is_active: c.is_active,
    gameCount,
    translations: normalizeTranslations(c.company_translations || []),
  };
}

export type AdminCompanyListItem = ReturnType<typeof toListItem>;

export async function listAdminCompanies(
  supabase: Client,
  { page, limit, search, sort_by, sort_order }: CompanyQueryParams
): Promise<
  | { ok: true; companies: AdminCompanyListItem[]; totalCount: number }
  | { ok: false; message: string }
> {
  const offset = (page - 1) * limit;
  const searchFilter = search?.trim() ? ilikeAnyFilter(["name", "slug"], search) : null;

  let countQuery = supabase.from("companies").select("id", { count: "exact", head: true });
  if (searchFilter) countQuery = countQuery.or(searchFilter);
  const { count: totalCount, error: countError } = await countQuery;
  if (countError) {
    logger.error("Error counting companies", { error: countError });
    return { ok: false, message: "Failed to count companies" };
  }

  let dataQuery = supabase.from("companies").select(
    `id, name, slug, website_url, logo_url, founded_year, headquarters,
           company_type, is_active,
           company_translations(company_id, language_code, description)`
  );
  if (searchFilter) dataQuery = dataQuery.or(searchFilter);
  const { data, error: dataError } = await dataQuery
    .order(sort_by, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (dataError) {
    logger.error("Error fetching companies", { error: dataError });
    return { ok: false, message: "Failed to fetch companies" };
  }

  const rows = (data || []) as unknown as CompanyRow[];
  const { counts: gameCounts, error: gameCountError } = await countGamesByCompany(
    supabase,
    rows.map((c) => c.id)
  );
  if (gameCountError) logger.error("Error counting company games", { error: gameCountError });
  return {
    ok: true,
    companies: rows.map((c) => toListItem(c, gameCounts[c.id] || 0)),
    totalCount: totalCount || 0,
  };
}

export async function createAdminCompany(supabase: Client, form: CompanyFormData) {
  const { data: company, error } = await supabase
    .from("companies")
    .insert({ ...companyValues(form), slug: form.slug })
    .select(COMPANY_COLUMNS)
    .single();
  if (error?.code === "23505") return { status: "conflict" as const };
  if (error) {
    logger.error("Error creating company", { error });
    return { status: "failed" as const };
  }

  const translationsSaved = await upsertCompanyTranslations(
    supabase,
    company.id,
    form.translations
  );
  if (!translationsSaved) {
    // Roll back so a retry does not hit the unique name/slug constraint.
    await supabase.from("companies").delete().eq("id", company.id);
    return { status: "failed" as const };
  }
  return {
    status: "ok" as const,
    company: {
      ...company,
      gameCount: 0,
      translations: normalizeTranslations(form.translations ?? []),
    },
  };
}
