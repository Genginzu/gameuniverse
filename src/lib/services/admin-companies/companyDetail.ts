/** Admin read, update and deletion of one company (`/api/admin/companies/[slug]`). */

import "server-only";

import { logger } from "@/lib/logger";
import type { CompanyFormData } from "@/lib/validations/admin-company-form";

import {
  COMPANY_COLUMNS,
  type CompanyClient as Client,
  companyTranslationsTable,
  companyValues,
  countCompanyGames,
  normalizeTranslations,
  upsertCompanyTranslations,
} from "./companyRows";

interface CompanyWithTranslations {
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

export async function getAdminCompany(supabase: Client, slug: string) {
  const { data, error } = await supabase
    .from("companies")
    .select(
      `id, name, slug, website_url, logo_url, founded_year, headquarters,
         company_type, is_active,
         company_translations(company_id, language_code, description)`
    )
    .eq("slug", slug)
    .single();
  const company = data as unknown as CompanyWithTranslations | null;
  if (error || !company) return null;

  const { count: gameCount, error: countError } = await countCompanyGames(supabase, company.id);
  if (countError) logger.error("Error counting company games", { error: countError });

  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    website_url: company.website_url,
    logo_url: company.logo_url,
    founded_year: company.founded_year,
    headquarters: company.headquarters,
    company_type: company.company_type,
    is_active: company.is_active,
    gameCount: gameCount || 0,
    translations: normalizeTranslations(company.company_translations || []),
  };
}

async function findCompany(supabase: Client, slug: string) {
  const { data, error } = await supabase
    .from("companies")
    .select("id, slug")
    .eq("slug", slug)
    .single();
  return error || !data ? null : data;
}

/** Distinct games using the company, or null when the slug is unknown. Throws on query error. */
export async function getAdminCompanyUsage(supabase: Client, slug: string) {
  const existing = await findCompany(supabase, slug);
  if (!existing) return null;
  const { count, error } = await countCompanyGames(supabase, existing.id);
  if (error) throw error;
  return count;
}

/** Updates the company (the slug is immutable), upserts translations, reads them back. */
export async function updateAdminCompany(
  supabase: Client,
  slug: string,
  form: Omit<CompanyFormData, "slug">
) {
  const existing = await findCompany(supabase, slug);
  if (!existing) return { status: "not_found" as const };

  const { data: updated, error: updateError } = await supabase
    .from("companies")
    .update(companyValues(form))
    .eq("id", existing.id)
    .select(COMPANY_COLUMNS)
    .single();
  if (updateError?.code === "23505") return { status: "conflict" as const };
  if (updateError || !updated) {
    logger.error("Error updating company", { error: updateError });
    return { status: "failed" as const };
  }

  const translationsSaved = await upsertCompanyTranslations(
    supabase,
    existing.id,
    form.translations
  );
  if (!translationsSaved) return { status: "translations_failed" as const };
  const { data: freshTranslations } = await companyTranslationsTable(supabase)
    .select("language_code, description")
    .eq("company_id", existing.id);
  const { count: gameCount } = await countCompanyGames(supabase, existing.id);

  return {
    status: "ok" as const,
    company: {
      ...updated,
      gameCount: gameCount || 0,
      translations: normalizeTranslations(
        (freshTranslations || []) as Array<{ language_code: string; description: string | null }>
      ),
    },
  };
}

export type CompanyDeleteResult =
  | { status: "deleted" }
  | { status: "not_found" }
  | { status: "in_use"; gameCount: number }
  | { status: "failed"; message: string };

/** Refuses a company used by games unless `force`, which first removes the game links. */
export async function deleteAdminCompany(
  supabase: Client,
  slug: string,
  force: boolean
): Promise<CompanyDeleteResult> {
  const existing = await findCompany(supabase, slug);
  if (!existing) return { status: "not_found" };

  const { count: usageCount, error: usageError } = await countCompanyGames(supabase, existing.id);
  if (usageError) {
    logger.error("Error checking company usage", { error: usageError });
    return { status: "failed", message: "Failed to check company usage" };
  }

  const gameCount = usageCount || 0;
  if (gameCount > 0 && !force) return { status: "in_use", gameCount };
  if (gameCount > 0) {
    const { error } = await supabase.from("game_companies").delete().eq("company_id", existing.id);
    if (error) {
      logger.error("Error cleaning up game_companies", { error });
      return { status: "failed", message: "Failed to remove company references from games" };
    }
  }

  const { error: translationDeleteError } = await companyTranslationsTable(supabase)
    .delete()
    .eq("company_id", existing.id);
  if (translationDeleteError) {
    logger.error("Error deleting company translations", { error: translationDeleteError });
  }

  const { error: deleteError } = await supabase.from("companies").delete().eq("id", existing.id);
  if (deleteError) {
    logger.error("Error deleting company", { error: deleteError });
    return { status: "failed", message: "Failed to delete company" };
  }
  return { status: "deleted" };
}
