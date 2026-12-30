/**
 * Resolves the IGDB references of a game to existing local rows (genres,
 * companies, platforms, languages, metadata) for the "duplicate a game"
 * pre-fill. Read-only: references unknown locally are left out.
 */
import "server-only";
import type { IGDBGame, IGDBNamedEntity } from "@/types/igdb";
import type { AdminGameFormData } from "@/lib/validations/admin-game-form";
import type { Company } from "@/types/admin-games";
import { tableByName } from "@/lib/utils/tableByName";
import { groupLanguageSupports } from "@/lib/services/game-import/languageSupports";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type NamedEntry = number | IGDBNamedEntity;
type LinkField =
  | "themes"
  | "game_modes"
  | "player_perspectives"
  | "franchises"
  | "series"
  | "game_engines"
  | "keywords";

interface LinkSpec {
  field: LinkField;
  table: string;
  fk: string;
  pick: (game: IGDBGame) => NamedEntry[];
}

const LINKS: LinkSpec[] = [
  {
    field: "themes",
    table: "themes",
    fk: "theme_id",
    pick: (g) => g.themes ?? [],
  },
  {
    field: "game_modes",
    table: "game_modes",
    fk: "game_mode_id",
    pick: (g) => g.game_modes ?? [],
  },
  {
    field: "player_perspectives",
    table: "player_perspectives",
    fk: "player_perspective_id",
    pick: (g) => g.player_perspectives ?? [],
  },
  {
    field: "franchises",
    table: "franchises",
    fk: "franchise_id",
    pick: (g) => [...(g.franchise ? [g.franchise] : []), ...(g.franchises ?? [])],
  },
  {
    field: "series",
    table: "series",
    fk: "series_id",
    pick: (g) => g.collections ?? [],
  },
  {
    field: "game_engines",
    table: "game_engines",
    fk: "game_engine_id",
    pick: (g) => g.game_engines ?? [],
  },
  {
    field: "keywords",
    table: "keywords",
    fk: "keyword_id",
    pick: (g) => g.keywords ?? [],
  },
];

const entryId = (entry: NamedEntry) => (typeof entry === "number" ? entry : entry.id);
const unique = <T>(values: T[]) => [...new Set(values)];

async function rowsByColumn<T>(
  supabase: AdminGamesClient,
  table: string,
  columns: string,
  column: string,
  values: Array<string | number>
): Promise<T[]> {
  if (values.length === 0) return [];
  const { data, error } = await tableByName(supabase, table).select(columns).in(column, values);
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data ?? []) as T[];
}

async function resolveLinks(supabase: AdminGamesClient, igdbGame: IGDBGame) {
  const resolved = await Promise.all(
    LINKS.map(async ({ field, table, fk, pick }) => {
      const igdbIds = unique(pick(igdbGame).map(entryId));
      const rows = await rowsByColumn<{
        id: string;
        igdb_id: number;
        name: string | null;
      }>(supabase, table, "id, igdb_id, name", "igdb_id", igdbIds);
      const byIgdbId = new Map(rows.map((row) => [row.igdb_id, row]));
      const links = igdbIds
        .map((id) => byIgdbId.get(id))
        .filter((row) => row !== undefined)
        .map((row) => ({ [fk]: row.id, name: row.name ?? undefined }));
      return [field, links] as const;
    })
  );
  return Object.fromEntries(resolved) as unknown as Pick<AdminGameFormData, LinkField>;
}

async function resolveGenres(supabase: AdminGamesClient, igdbGame: IGDBGame) {
  const slugs = unique((igdbGame.genres ?? []).map((genre) => genre.slug));
  const rows = await rowsByColumn<{ id: string }>(supabase, "genres", "id", "slug", slugs);
  return rows.map((row) => ({ genre_id: row.id }));
}

async function resolveCompanies(supabase: AdminGamesClient, igdbGame: IGDBGame) {
  const involved = igdbGame.involved_companies ?? [];
  const rows = await rowsByColumn<Company>(
    supabase,
    "companies",
    "id, name, slug",
    "slug",
    unique(involved.map((ic) => ic.company.slug))
  );
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const formCompanies: AdminGameFormData["companies"] = [];
  for (const role of ["developer", "publisher"] as const) {
    const ids = unique(
      involved
        .filter((ic) => ic[role])
        .map((ic) => bySlug.get(ic.company.slug)?.id)
        .filter((id): id is string => Boolean(id))
    );
    ids.forEach((id, index) =>
      formCompanies.push({ company_id: id, role, is_primary: index === 0 })
    );
  }
  return { formCompanies, companies: rows };
}

async function resolvePlatforms(supabase: AdminGamesClient, igdbGame: IGDBGame) {
  const igdbIds = unique((igdbGame.platforms ?? []).map((platform) => platform.id));
  const rows = await rowsByColumn<{ id: string }>(supabase, "platforms", "id", "igdb_id", igdbIds);
  return rows.map((row) => ({ platform_id: row.id }));
}

async function resolveLanguages(supabase: AdminGamesClient, igdbGame: IGDBGame) {
  const grouped = groupLanguageSupports(igdbGame);
  const rows = await rowsByColumn<{ code: string; name: string }>(
    supabase,
    "supported_languages",
    "code, name",
    "code",
    grouped.map((lang) => lang.code)
  );
  const names = new Map(rows.map((row) => [row.code, row.name]));
  return grouped.map((lang) => ({
    language_code: lang.code,
    language_name: names.get(lang.code) ?? lang.name,
    has_audio: lang.hasAudio,
    has_subtitles: lang.hasSubtitles,
    has_interface: lang.hasInterface,
  }));
}

export async function resolveIgdbPrefillReferences(supabase: AdminGamesClient, igdbGame: IGDBGame) {
  const [links, genres, companies, gamePlatforms, languages] = await Promise.all([
    resolveLinks(supabase, igdbGame),
    resolveGenres(supabase, igdbGame),
    resolveCompanies(supabase, igdbGame),
    resolvePlatforms(supabase, igdbGame),
    resolveLanguages(supabase, igdbGame),
  ]);
  return {
    fields: {
      ...links,
      genres,
      companies: companies.formCompanies,
      game_platforms: gamePlatforms,
      languages,
    },
    companies: companies.companies,
  };
}
