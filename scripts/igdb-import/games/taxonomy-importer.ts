/** Genres and companies of an imported game: find-or-create, then link. */

import { createScriptClient } from "../shared/supabase-client";
import type { IGDBGame } from "../../../src/types/igdb";
import { companyTypeFromRoles } from "../../../src/lib/utils/companyType";

type InvolvedCompany = NonNullable<IGDBGame["involved_companies"]>[number];

export interface RelatedEntities {
  genreIds: string[];
  developerIds: string[];
  publisherIds: string[];
}

export async function ensureRelatedEntities(
  igdbGame: IGDBGame,
  verbose: boolean
): Promise<RelatedEntities> {
  const genreIds = await ensureGenres(igdbGame.genres || []);
  const { developerIds, publisherIds } = await ensureCompanies(igdbGame.involved_companies || []);

  if (verbose) {
    console.log(
      `[Importer] Related entities - Genres: ${genreIds.length}, Devs: ${developerIds.length}, Pubs: ${publisherIds.length}`
    );
  }

  return { genreIds, developerIds, publisherIds };
}

/** Genre ids by slug; new genres get an EN translation (IGDB data is English only). */
async function ensureGenres(
  igdbGenres: Array<{ id: number; name: string; slug: string }>
): Promise<string[]> {
  if (igdbGenres.length === 0) return [];

  const supabase = createScriptClient();
  const genreIds: string[] = [];

  for (const igdbGenre of igdbGenres) {
    const { data: existingGenre } = await supabase
      .from("genres")
      .select("id")
      .eq("slug", igdbGenre.slug)
      .single();

    if (existingGenre) {
      genreIds.push(existingGenre.id);
      continue;
    }

    const { data: newGenre, error } = await supabase
      .from("genres")
      .insert({ slug: igdbGenre.slug })
      .select("id")
      .single();

    if (newGenre && !error) {
      genreIds.push(newGenre.id);
      await supabase
        .from("genre_translations")
        .insert([{ genre_id: newGenre.id, language_code: "en", name: igdbGenre.name }]);
    }
  }

  return genreIds;
}

async function ensureCompanies(
  involvedCompanies: InvolvedCompany[]
): Promise<{ developerIds: string[]; publisherIds: string[] }> {
  const developerIds: string[] = [];
  const publisherIds: string[] = [];

  if (involvedCompanies.length === 0) {
    return { developerIds, publisherIds };
  }

  const supabase = createScriptClient();

  for (const ic of involvedCompanies) {
    const { data: existingCompany } = await supabase
      .from("companies")
      .select("id")
      .eq("slug", ic.company.slug)
      .single();

    let companyId = existingCompany?.id;

    if (!companyId) {
      const { data: newCompany } = await supabase
        .from("companies")
        .insert({
          name: ic.company.name,
          slug: ic.company.slug,
          company_type: companyTypeFromRoles(ic),
        })
        .select("id")
        .single();

      // companies.name is unique: an IGDB homonym with another slug reuses the existing row.
      const homonym = newCompany
        ? null
        : await supabase.from("companies").select("id").eq("name", ic.company.name).maybeSingle();
      companyId = newCompany?.id ?? homonym?.data?.id;
      if (!companyId) continue;
    }

    if (ic.developer) developerIds.push(companyId);
    if (ic.publisher) publisherIds.push(companyId);
  }

  return { developerIds, publisherIds };
}

export async function linkGenres(gameId: string, genreIds: string[]): Promise<void> {
  const rows = genreIds.map((genreId) => ({ game_id: gameId, genre_id: genreId }));
  await createScriptClient().from("game_genres").insert(rows);
}

/** The first company of each role is the primary one. */
export async function linkCompanies(
  gameId: string,
  companyIds: string[],
  role: "developer" | "publisher"
): Promise<void> {
  const rows = companyIds.map((companyId, index) => ({
    game_id: gameId,
    company_id: companyId,
    role,
    is_primary: index === 0,
  }));
  await createScriptClient().from("game_companies").insert(rows);
}
