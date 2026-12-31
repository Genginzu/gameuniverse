import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveCharacterIdFilter } from "../characterListingFilters";

function linkPage(from: number, size: number) {
  return Array.from({ length: size }, (_, i) => ({ character_id: `c${from + i}` }));
}

/** Role lookup returns one role; the link table holds `linkCount` rows served by range. */
function clientWithLinks(linkCount: number) {
  const range = vi.fn((from: number, to: number) => {
    const size = Math.max(0, Math.min(to, linkCount - 1) - from + 1);
    return Promise.resolve({ data: linkPage(from, size), error: null });
  });
  const linksQuery = { in: () => linksQuery, order: () => linksQuery, range };
  const from = (table: string) =>
    table === "character_roles"
      ? { select: () => ({ in: () => Promise.resolve({ data: [{ id: "r1" }], error: null }) }) }
      : { select: () => linksQuery };
  return { client: { from } as unknown as SupabaseClient, range };
}

describe("resolveCharacterIdFilter", () => {
  it("returns null when no role or platform filter is set", async () => {
    const { client } = clientWithLinks(0);
    expect(await resolveCharacterIdFilter(client, { roles: [], platforms: [] })).toBeNull();
  });

  it("reads every role link past the 1000-row page limit", async () => {
    const { client, range } = clientWithLinks(2500);
    const ids = await resolveCharacterIdFilter(client, { roles: ["hero"], platforms: [] });

    expect(ids).toHaveLength(2500);
    expect(range.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });
});
