import type { MetadataRoute } from "next";
import { createAnonymousServerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { getSiteUrl } from "@/lib/utils/siteUrl";

// Rebuilt once a day; the anonymous client reads no cookies, so the route
// stays static instead of running a function on every crawler request.
export const revalidate = 86400;

const BASE_URL = getSiteUrl();
const LOCALES = ["fr", "en"] as const;
/** PostgREST returns at most 1000 rows per request. */
const PAGE_SIZE = 1000;
/**
 * Games listed. A sitemap holds at most 50,000 URLs; this leaves room for
 * characters, players and static pages. Every listed page invites crawlers
 * to render it, and each cold render costs Vercel ISR writes (Hobby: 200K /
 * 30 days): lower it if that quota runs short.
 */
const MAX_GAMES = 45_000;

type Frequency = MetadataRoute.Sitemap[number]["changeFrequency"];

interface SitemapRow {
  path: string;
  updatedAt: string | null;
}

interface PageResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

function entry(
  path: string,
  changeFrequency: Frequency,
  priority: number,
  lastModified?: string | null
): MetadataRoute.Sitemap[number] {
  return {
    url: `${BASE_URL}/fr${path}`,
    lastModified: lastModified ? new Date(lastModified) : new Date(),
    changeFrequency,
    priority,
    alternates: {
      languages: Object.fromEntries(
        LOCALES.map((locale) => [locale, `${BASE_URL}/${locale}${path}`])
      ),
    },
  };
}

/** Reads a query page by page; a failed page ends the list instead of failing the sitemap. */
async function readAllPages<T extends { updated_at: string | null }>(
  label: string,
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  toPath: (row: T) => string,
  limit = Number.POSITIVE_INFINITY
): Promise<SitemapRow[]> {
  const rows: SitemapRow[] = [];
  while (rows.length < limit) {
    const from = rows.length;
    const to = Math.min(from + PAGE_SIZE, limit) - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) {
      logger.error("Sitemap query failed", { label, error });
      break;
    }
    const page = data ?? [];
    rows.push(...page.map((row) => ({ path: toPath(row), updatedAt: row.updated_at })));
    if (page.length < to - from + 1) break;
  }
  return rows;
}

function loadDynamicPaths() {
  const supabase = createAnonymousServerClient();

  return Promise.all([
    readAllPages(
      "games",
      (from, to) =>
        supabase
          .from("games")
          .select("slug, updated_at")
          .eq("is_adult", false)
          // Primary-key order: sorting on popularity hit the anon statement
          // timeout past a few thousand rows.
          .order("id")
          .range(from, to),
      (game) => `/games/${game.slug}`,
      MAX_GAMES
    ),
    readAllPages(
      "characters",
      (from, to) =>
        supabase.from("characters").select("slug, updated_at").order("id").range(from, to),
      (character) => `/characters/${character.slug}`
    ),
    readAllPages(
      "players",
      (from, to) =>
        supabase
          .from("profiles")
          .select("id, updated_at")
          .is("deletion_requested_at", null)
          .order("id")
          .range(from, to),
      (profile) => `/players/${profile.id}`
    ),
  ]);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [games, characters, players] = await loadDynamicPaths();

  const staticPages = [
    entry("", "daily", 1.0),
    entry("/games", "daily", 0.9),
    entry("/characters", "daily", 0.8),
    entry("/players", "weekly", 0.7),
    entry("/discussions", "daily", 0.7),
    entry("/mentions-legales", "yearly", 0.2),
    entry("/confidentialite", "yearly", 0.2),
    entry("/cookies", "yearly", 0.2),
    entry("/cgv", "yearly", 0.2),
    entry("/cgu", "yearly", 0.2),
  ];

  return [
    ...staticPages,
    ...games.map((row) => entry(row.path, "weekly", 0.8, row.updatedAt)),
    ...characters.map((row) => entry(row.path, "weekly", 0.7, row.updatedAt)),
    ...players.map((row) => entry(row.path, "monthly", 0.5, row.updatedAt)),
  ];
}
