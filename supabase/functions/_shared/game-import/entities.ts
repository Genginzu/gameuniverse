/**
 * Genres, companies and platforms management for IGDB imports.
 * Deno port of src/lib/services/game-import/entities.ts.
 *
 * Defensive filtering: IGDB sometimes sends partially expanded objects
 * (e.g. `involved_companies` with no `company` field, or genres with
 * a missing slug). We skip those entries instead of crashing the
 * whole import.
 */

import { getSupabaseAdmin } from "../supabase-admin.ts";
import { logger } from "../logger.ts";
import type { IGDBGame } from "../igdb-types.ts";

export interface RelatedEntities {
  genreIds: string[];
  developerIds: string[];
  publisherIds: string[];
}

export async function ensureRelatedEntities(igdbGame: IGDBGame): Promise<RelatedEntities> {
  const genreIds = await ensureGenres(igdbGame.genres ?? []);
  const { developerIds, publisherIds } = await ensureCompanies(igdbGame.involved_companies ?? []);
  return { genreIds, developerIds, publisherIds };
}

export async function ensureGenres(
  igdbGenres: Array<{ id: number; name: string; slug: string } | null | undefined>
): Promise<string[]> {
  // Filter out genres without a usable slug — IGDB occasionally sends
  // a numeric ID instead of the expanded object.
  const valid = igdbGenres.filter(
    (g): g is { id: number; name: string; slug: string } =>
      g != null && typeof g === "object" && typeof g.slug === "string" && g.slug.length > 0
  );
  if (valid.length === 0) return [];

  const supabase = getSupabaseAdmin();
  const genreIds: string[] = [];

  for (const igdbGenre of valid) {
    const { data: existing } = await supabase
      .from("genres")
      .select("id")
      .eq("slug", igdbGenre.slug)
      .single();

    if (existing) {
      genreIds.push(existing.id as string);
      continue;
    }

    const { data: created, error } = await supabase
      .from("genres")
      .insert({ slug: igdbGenre.slug })
      .select("id")
      .single();

    if (created && !error) {
      const id = created.id as string;
      genreIds.push(id);
      await supabase.from("genre_translations").insert({
        genre_id: id,
        language_code: "en",
        name: igdbGenre.name,
      });
    } else {
      logger.error("Failed to create genre", { slug: igdbGenre.slug, error });
    }
  }

  return genreIds;
}

export async function ensureCompanies(
  involvedCompanies: Array<
    | {
        company?: { id: number; name: string; slug: string } | null;
        developer?: boolean;
        publisher?: boolean;
      }
    | null
    | undefined
  >
): Promise<{ developerIds: string[]; publisherIds: string[] }> {
  const developerIds: string[] = [];
  const publisherIds: string[] = [];

  // Filter out entries where `company` isn't expanded with a slug —
  // IGDB sends raw IDs sometimes, especially right after a game is
  // created on their side.
  const valid = involvedCompanies.filter(
    (
      ic
    ): ic is {
      company: { id: number; name: string; slug: string };
      developer?: boolean;
      publisher?: boolean;
    } =>
      ic != null &&
      typeof ic === "object" &&
      ic.company != null &&
      typeof ic.company === "object" &&
      typeof ic.company.slug === "string" &&
      ic.company.slug.length > 0
  );

  if (valid.length === 0) {
    return { developerIds, publisherIds };
  }

  const supabase = getSupabaseAdmin();

  for (const ic of valid) {
    const { data: existing } = await supabase
      .from("companies")
      .select("id")
      .eq("slug", ic.company.slug)
      .single();

    let companyId: string;

    if (existing) {
      companyId = existing.id as string;
    } else {
      const { data: created, error } = await supabase
        .from("companies")
        .insert({
          name: ic.company.name,
          slug: ic.company.slug,
          company_type: ic.developer && !ic.publisher
            ? "developer"
            : ic.publisher && !ic.developer
              ? "publisher"
              : "both",
        })
        .select("id")
        .single();

      // companies.name is unique: an IGDB homonym with another slug reuses the existing row.
      const homonym = created
        ? null
        : await supabase.from("companies").select("id").eq("name", ic.company.name).maybeSingle();
      const resolvedId = created?.id ?? homonym?.data?.id;
      if (!resolvedId) {
        logger.error("Failed to create company", { name: ic.company.name, error });
        continue;
      }

      companyId = resolvedId as string;
    }

    if (ic.developer) developerIds.push(companyId);
    if (ic.publisher) publisherIds.push(companyId);
  }

  return { developerIds, publisherIds };
}

export async function linkGenres(gameId: string, genreIds: string[]): Promise<void> {
  if (genreIds.length === 0) return;
  const supabase = getSupabaseAdmin();
  const rows = genreIds.map((genreId) => ({ game_id: gameId, genre_id: genreId }));
  const { error } = await supabase.from("game_genres").insert(rows);
  if (error && !error.message?.includes("duplicate")) {
    logger.error("Error linking genres", { gameId, error });
  }
}

export async function linkCompanies(
  gameId: string,
  companyIds: string[],
  role: "developer" | "publisher"
): Promise<void> {
  if (companyIds.length === 0) return;
  const supabase = getSupabaseAdmin();
  const rows = companyIds.map((companyId, index) => ({
    game_id: gameId,
    company_id: companyId,
    role,
    is_primary: index === 0,
  }));
  const { error } = await supabase.from("game_companies").insert(rows);
  if (error && !error.message?.includes("duplicate")) {
    logger.error("Error linking companies", { gameId, role, error });
  }
}

export async function ensurePlatforms(igdbGame: IGDBGame): Promise<string[]> {
  if (!igdbGame.platforms || igdbGame.platforms.length === 0) return [];

  // Defensive filter: keep only platforms with a usable id.
  const valid = igdbGame.platforms.filter(
    (p): p is { id: number; name: string } =>
      p != null && typeof p === "object" && typeof p.id === "number"
  );
  if (valid.length === 0) return [];

  const supabase = getSupabaseAdmin();
  const platformIds: string[] = [];

  for (const igdbPlatform of valid) {
    const name = igdbPlatform.name || `platform-${igdbPlatform.id}`;
    const slug = name
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    const { data: existing } = await supabase
      .from("platforms")
      .select("id")
      .eq("igdb_id", igdbPlatform.id)
      .single();

    if (existing) {
      platformIds.push(existing.id as string);
      continue;
    }

    const { data: created, error } = await supabase
      .from("platforms")
      .insert({ slug, igdb_id: igdbPlatform.id })
      .select("id")
      .single();

    if (error || !created) {
      logger.error("Failed to create platform", { name, error });
      continue;
    }

    const id = created.id as string;
    platformIds.push(id);

    await supabase
      .from("platform_translations")
      .insert({ platform_id: id, language_code: "en", name });
  }

  return platformIds;
}

export async function linkPlatforms(gameId: string, platformIds: string[]): Promise<void> {
  if (platformIds.length === 0) return;

  const supabase = getSupabaseAdmin();
  const rows = platformIds.map((platformId) => ({
    game_id: gameId,
    platform_id: platformId,
  }));

  const { error } = await supabase.from("game_platforms").insert(rows);

  if (error && !error.message?.includes("duplicate")) {
    logger.error("Error linking platforms", { gameId, error });
  }
}

export async function syncPlatforms(gameId: string, igdbGame: IGDBGame): Promise<void> {
  const platformIds = await ensurePlatforms(igdbGame);
  if (platformIds.length === 0) return;

  const supabase = getSupabaseAdmin();

  const { data: existingLinks } = await supabase
    .from("game_platforms")
    .select("platform_id")
    .eq("game_id", gameId);

  const existingIds = new Set(
    (existingLinks ?? []).map((l: { platform_id: string }) => l.platform_id)
  );
  const newIds = platformIds.filter((id) => !existingIds.has(id));

  // IGDB sent platforms: those it no longer lists are removed.
  const { error: pruneError } = await supabase
    .from("game_platforms")
    .delete()
    .eq("game_id", gameId)
    .not("platform_id", "in", `(${platformIds.join(",")})`);
  if (pruneError) logger.error("Error pruning platforms", { gameId, error: pruneError });

  if (newIds.length === 0) return;

  const rows = newIds.map((platformId) => ({ game_id: gameId, platform_id: platformId }));
  const { error } = await supabase.from("game_platforms").insert(rows);
  if (error) {
    logger.error("Error syncing platforms", { gameId, error });
  }
}
