import type { AvailableCharacter, AvailableGame, AvailableRole } from "@/types/admin-characters";

/** Max ids per `/summaries` request (route limit). */
const SUMMARY_BATCH = 100;

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url);
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Summaries of the given ids, batched; a failed batch is left out. */
async function fetchSummaries<T>(path: string, listKey: string, ids: string[], locale: string) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const responses = await Promise.all(
    chunk(unique, SUMMARY_BATCH).map((batch) =>
      getJson<Record<string, T[] | undefined>>(`${path}?locale=${locale}&ids=${batch.join(",")}`)
    )
  );
  return responses.flatMap((response) => response?.[listKey] ?? []);
}

export const fetchGameSummaries = (ids: string[], locale: string) =>
  fetchSummaries<AvailableGame>("/api/admin/games/summaries", "games", ids, locale);

export const fetchCharacterSummaries = (ids: string[], locale: string) =>
  fetchSummaries<AvailableCharacter>("/api/admin/characters/summaries", "characters", ids, locale);

interface RoleRow {
  id: string;
  slug: string;
  translations?: Array<{ language_code: string; name: string }>;
}

export async function fetchCharacterRoles(locale: string): Promise<AvailableRole[]> {
  const body = await getJson<{ roles?: RoleRow[] }>(
    `/api/admin/roles?locale=${locale}&limit=100&sort_by=name&sort_order=asc`
  );
  return (body?.roles ?? []).map((role) => {
    const translations = role.translations ?? [];
    const translation =
      translations.find((t) => t.language_code === locale) ?? translations[0];
    return { id: role.id, slug: role.slug, name: translation?.name ?? role.slug };
  });
}

/** Adds `item` to `items` unless an item with the same id is already there. */
export function withItem<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((existing) => existing.id === item.id) ? items : [...items, item];
}
