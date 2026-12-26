import "server-only";
import type { GlobalSyncDb } from "@/types/global-sync";

/** Links IGDB involved companies to a game, creating missing companies. */
export async function linkCompaniesBatch(
  supabase: GlobalSyncDb,
  gameId: string,
  companies: Array<{
    company: { id: number; name: string; slug: string };
    developer: boolean;
    publisher: boolean;
  }>
) {
  if (companies.length === 0) return;

  const uniqueBySlug = new Map<string, { id: number; name: string; slug: string }>();
  for (const ic of companies) uniqueBySlug.set(ic.company.slug, ic.company);
  const slugs = [...uniqueBySlug.keys()];

  const { data: existing } = await supabase.from("companies").select("id, slug").in("slug", slugs);

  const idBySlug = new Map<string, string>();
  for (const row of existing || []) idBySlug.set(row.slug, row.id);

  const missing = [...uniqueBySlug.values()].filter((c) => !idBySlug.has(c.slug));
  if (missing.length > 0) {
    const { data: created } = await supabase
      .from("companies")
      .insert(missing.map((c) => ({ name: c.name, slug: c.slug })))
      .select("id, slug");

    for (const row of created || []) idBySlug.set(row.slug, row.id);
  }

  const rows: Array<{ game_id: string; company_id: string; role: string; is_primary: boolean }> =
    [];
  let devIdx = 0,
    pubIdx = 0;

  for (const ic of companies) {
    const cid = idBySlug.get(ic.company.slug);
    if (!cid) continue;
    if (ic.developer)
      rows.push({
        game_id: gameId,
        company_id: cid,
        role: "developer",
        is_primary: devIdx++ === 0,
      });
    if (ic.publisher)
      rows.push({
        game_id: gameId,
        company_id: cid,
        role: "publisher",
        is_primary: pubIdx++ === 0,
      });
  }

  if (rows.length > 0) await supabase.from("game_companies").insert(rows);
}
