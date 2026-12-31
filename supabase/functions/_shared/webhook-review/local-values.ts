/**
 * Reads the current local value of every field a webhook touches, in the
 * same normalised shape as incoming-values.ts so both can be compared.
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { untypedTable } from "../untyped-table.ts";
import {
  EMPTY_VALUE,
  type FieldValue,
  countedListValue,
  imageListValue,
  imageValue,
  namedListValue,
  textValue,
  videoKey,
} from "./field-values.ts";
import {
  type FieldValues,
  type ReviewField,
  NAMED_METADATA_FIELDS,
  ageRatingEntry,
  multiplayerSignature,
} from "./incoming-values.ts";

type Row = Record<string, unknown>;
type Named = { igdb_id?: number | null; name?: string | null; slug?: string | null } | null;

const NAMED_LINKS: Record<(typeof NAMED_METADATA_FIELDS)[number], [string, string]> = {
  themes: ["game_themes", "themes"],
  game_modes: ["game_game_modes", "game_modes"],
  player_perspectives: ["game_player_perspectives", "player_perspectives"],
  keywords: ["game_keywords", "keywords"],
  game_engines: ["game_game_engines", "game_engines"],
};

async function rows(supabase: SupabaseClient, table: string, select: string, gameId: string) {
  const { data } = await untypedTable(supabase, table).select(select).eq("game_id", gameId);
  return (data ?? []) as Row[];
}

function enName(translations: unknown): string | null {
  const list = (translations ?? []) as Array<{ name?: string; language_code?: string }>;
  return list.find((t) => t.language_code === "en")?.name ?? list[0]?.name ?? null;
}

function namedLinkValue(list: Row[], refKey: string, prefix = ""): FieldValue {
  return namedListValue(
    list.map((row) => {
      const ref = row[refKey] as Named;
      const key = ref?.igdb_id != null ? `${prefix}${ref.igdb_id}` : `${prefix}local:${ref?.slug ?? ""}`;
      return { key, name: ref?.name ?? ref?.slug };
    })
  );
}

async function gameAndTranslation(supabase: SupabaseClient, gameId: string): Promise<FieldValues> {
  const [{ data: game }, { data: translation }] = await Promise.all([
    supabase
      .from("games")
      .select(
        "slug, release_date, metascore, cover_image_url, background_image_url, igdb_total_rating"
      )
      .eq("id", gameId)
      .single(),
    untypedTable(supabase, "game_translations")
      .select("title, description, storyline")
      .eq("game_id", gameId)
      .eq("language_code", "en")
      .maybeSingle(),
  ]);
  const g = (game ?? {}) as Row;
  const t = (translation ?? {}) as Row;
  const rating = g.igdb_total_rating;
  return {
    name: textValue(t.title),
    summary: textValue(t.description),
    storyline: textValue(t.storyline),
    slug: textValue(g.slug),
    release_date: textValue(typeof g.release_date === "string" ? g.release_date.slice(0, 10) : null),
    metascore: textValue(g.metascore),
    cover_image: imageValue(g.cover_image_url as string | null),
    background_image: imageValue(g.background_image_url as string | null),
    igdb_rating: textValue(rating != null ? Number(rating).toFixed(2) : null),
  };
}

type Loader = (supabase: SupabaseClient, gameId: string) => Promise<FieldValue>;

const LOADERS: Partial<Record<ReviewField, Loader>> = {
  genres: async (s, id) => {
    const list = await rows(s, "game_genres", "genres(slug, genre_translations(name, language_code))", id);
    return namedListValue(
      list.map((row) => {
        const genre = row.genres as { slug?: string; genre_translations?: unknown } | null;
        return { key: genre?.slug ?? "", name: enName(genre?.genre_translations) ?? genre?.slug };
      })
    );
  },
  platforms: async (s, id) => {
    const select = "platforms(igdb_id, slug, platform_translations(name, language_code))";
    const list = await rows(s, "game_platforms", select, id);
    return namedListValue(
      list.map((row) => {
        const p = row.platforms as { igdb_id?: number; slug?: string; platform_translations?: unknown } | null;
        return { key: p?.igdb_id != null ? String(p.igdb_id) : `local:${p?.slug}`, name: enName(p?.platform_translations) ?? p?.slug };
      })
    );
  },
  companies: async (s, id) => {
    const list = await rows(s, "game_companies", "role, companies(slug, name)", id);
    return namedListValue(
      list.map((row) => {
        const c = row.companies as { slug?: string; name?: string } | null;
        const role = row.role as string;
        const suffix = role === "developer" ? "dev" : "pub";
        return { key: `${c?.slug}:${role}`, name: `${c?.name ?? c?.slug} (${suffix})` };
      })
    );
  },
  screenshots: async (s, id) =>
    imageListValue((await rows(s, "game_screenshots", "url", id)).map((r) => r.url as string)),
  artworks: async (s, id) =>
    imageListValue((await rows(s, "game_artwork", "url", id)).map((r) => r.url as string)),
  videos: async (s, id) =>
    countedListValue((await rows(s, "game_videos", "url", id)).map((r) => videoKey(r.url as string))),
  age_ratings: async (s, id) => {
    const select = "ratings(code, display_name, rating_systems(code))";
    const list = await rows(s, "game_ratings", select, id);
    return namedListValue(
      list.flatMap((row) => {
        const rating = row.ratings as {
          code?: string;
          display_name?: string;
          rating_systems?: { code?: string } | null;
        } | null;
        const system = rating?.rating_systems?.code;
        if (!system || !rating?.code) return [];
        return [ageRatingEntry(system, rating.code, rating.display_name)];
      })
    );
  },
  similar_games: async (s, id) =>
    countedListValue(
      (await rows(s, "game_similar_games", "similar_igdb_id", id)).map((r) => String(r.similar_igdb_id))
    ),
  franchises: async (s, id) => {
    const [franchises, series] = await Promise.all([
      rows(s, "game_franchises", "franchises(igdb_id, name, slug)", id),
      rows(s, "game_series", "series(igdb_id, name, slug)", id),
    ]);
    const f = namedLinkValue(franchises, "franchises", "f:");
    const c = namedLinkValue(series, "series", "c:");
    if (f.count === 0 && c.count === 0) return EMPTY_VALUE;
    return {
      keys: [...f.keys, ...c.keys],
      display: [f.display, c.display].filter(Boolean).join(", ") || null,
      count: f.count + c.count,
    };
  },
  websites: async (s, id) =>
    namedListValue((await rows(s, "game_websites", "url", id)).map((r) => ({ key: r.url as string }))),
  multiplayer_modes: async (s, id) => {
    const list = await rows(s, "game_multiplayer_modes", "*", id);
    return countedListValue(
      list.map((r) =>
        multiplayerSignature({
          platform: (r.igdb_platform_id as number | null) ?? undefined,
          campaigncoop: Boolean(r.campaign_coop),
          dropin: Boolean(r.drop_in),
          lancoop: Boolean(r.lan_coop),
          offlinecoop: Boolean(r.offline_coop),
          offlinecoopmax: (r.offline_coop_max as number | null) ?? undefined,
          offlinemax: (r.offline_max as number | null) ?? undefined,
          onlinecoop: Boolean(r.online_coop),
          onlinecoopmax: (r.online_coop_max as number | null) ?? undefined,
          onlinemax: (r.online_max as number | null) ?? undefined,
          splitscreen: Boolean(r.splitscreen),
          splitscreenonline: Boolean(r.splitscreen_online),
        })
      )
    );
  },
};

for (const field of NAMED_METADATA_FIELDS) {
  const [linkTable, refTable] = NAMED_LINKS[field];
  LOADERS[field] = async (s, id) =>
    namedLinkValue(await rows(s, linkTable, `${refTable}(igdb_id, name, slug)`, id), refTable);
}

/** Local values of the given fields (scalar fields are always loaded). */
export async function loadLocalFieldValues(
  supabase: SupabaseClient,
  gameId: string,
  fields: ReviewField[]
): Promise<FieldValues> {
  const relational = fields.filter((field) => LOADERS[field]);
  const [base, ...loaded] = await Promise.all([
    gameAndTranslation(supabase, gameId),
    ...relational.map((field) => LOADERS[field]!(supabase, gameId)),
  ]);
  const values: FieldValues = { ...base };
  relational.forEach((field, index) => {
    values[field] = loaded[index];
  });
  return values;
}
