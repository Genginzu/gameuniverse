import "server-only";
import { logger } from "@/lib/logger";
import { companyTypeFromRoles, mergeCompanyTypes, type CompanyType } from "@/lib/utils/companyType";
import type { GlobalSyncDb } from "@/types/global-sync";

interface InvolvedCompany {
  company: { id: number; name: string; slug: string };
  developer: boolean;
  publisher: boolean;
}

interface CompanyEntry {
  name: string;
  slug: string;
  type: CompanyType;
}

function collectCompanies(companies: InvolvedCompany[]): CompanyEntry[] {
  const bySlug = new Map<string, CompanyEntry>();
  for (const ic of companies) {
    const type = companyTypeFromRoles(ic);
    const known = bySlug.get(ic.company.slug);
    if (known) known.type = mergeCompanyTypes(known.type, type);
    else bySlug.set(ic.company.slug, { name: ic.company.name, slug: ic.company.slug, type });
  }
  return [...bySlug.values()];
}

/**
 * Maps each IGDB slug to a local company id, creating the missing companies.
 * companies.name is unique, so an IGDB homonym with another slug reuses the same-name row
 * instead of failing the whole insert.
 */
async function resolveCompanyIds(supabase: GlobalSyncDb, entries: CompanyEntry[]) {
  const idBySlug = new Map<string, string>();
  const { data: bySlug } = await supabase
    .from("companies")
    .select("id, slug")
    .in(
      "slug",
      entries.map((e) => e.slug)
    );
  for (const row of bySlug || []) idBySlug.set(row.slug, row.id);

  const missing = entries.filter((e) => !idBySlug.has(e.slug));
  if (missing.length === 0) return idBySlug;

  const { error: insertError } = await supabase.from("companies").upsert(
    missing.map((e) => ({ name: e.name, slug: e.slug, company_type: e.type })),
    { onConflict: "name", ignoreDuplicates: true }
  );
  if (insertError) logger.error("Failed to create companies", { error: insertError });

  const { data: byName } = await supabase
    .from("companies")
    .select("id, name")
    .in(
      "name",
      missing.map((e) => e.name)
    );
  const idByName = new Map<string, string>();
  for (const row of byName || []) idByName.set(row.name, row.id);
  for (const e of missing) {
    const id = idByName.get(e.name);
    if (id) idBySlug.set(e.slug, id);
  }
  return idBySlug;
}

/** Links IGDB involved companies to a game, creating missing companies. */
export async function linkCompaniesBatch(
  supabase: GlobalSyncDb,
  gameId: string,
  companies: InvolvedCompany[]
) {
  if (companies.length === 0) return;

  const idBySlug = await resolveCompanyIds(supabase, collectCompanies(companies));

  const rows: Array<{ game_id: string; company_id: string; role: string; is_primary: boolean }> =
    [];
  const seen = new Set<string>();
  const primaryTaken = { developer: false, publisher: false };

  for (const ic of companies) {
    const cid = idBySlug.get(ic.company.slug);
    if (!cid) continue;
    for (const role of ["developer", "publisher"] as const) {
      if (!ic[role] || seen.has(`${cid}:${role}`)) continue;
      seen.add(`${cid}:${role}`);
      rows.push({ game_id: gameId, company_id: cid, role, is_primary: !primaryTaken[role] });
      primaryTaken[role] = true;
    }
  }

  if (rows.length === 0) return;
  const { error } = await supabase.from("game_companies").insert(rows);
  if (error) logger.error("Failed to link companies", { gameId, error });
}
