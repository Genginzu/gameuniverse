/**
 * Shared test suite for admin character taxonomy routes (genders, species).
 *
 * Both routes share the same contract (slug + translations, character count,
 * FK set to NULL on delete), so the suite runs against the real handlers of
 * each route with a queue-based Supabase mock.
 */

import { describe, test, expect, beforeEach } from "vitest";
import {
  ID_A,
  ID_B,
  VALID_PAYLOAD,
  makeRequest,
  taxonomyFixtures,
  type TaxonomyRouteSuiteConfig,
} from "./taxonomy-route-fixtures";
import { runTaxonomyWriteTests } from "./taxonomy-route-write-tests";

export type { TaxonomyRouteSuiteConfig };

export function runTaxonomyRouteSuite(config: TaxonomyRouteSuiteConfig) {
  const { db, listKey, foreignKey, translationsTable, table, itemKey } = config;
  const { listUrl, detailUrl, ctx, row } = taxonomyFixtures(config);

  beforeEach(() => {
    db.reset();
  });

  describe("auth", () => {
    const callEveryHandler = () =>
      Promise.all([
        config.list.GET(makeRequest(listUrl)),
        config.list.POST(makeRequest(listUrl, "POST", VALID_PAYLOAD)),
        config.detail.GET(makeRequest(detailUrl), ctx()),
        config.detail.PUT(makeRequest(detailUrl, "PUT", VALID_PAYLOAD), ctx()),
        config.detail.DELETE(makeRequest(detailUrl, "DELETE"), ctx()),
      ]);

    test("every handler answers 401 to a signed-out caller", async () => {
      config.routeEnv.signOut();
      for (const res of await callEveryHandler()) expect(res.status).toBe(401);
      expect(db.calls).toHaveLength(0);
    });

    test("every handler answers 403 to a non-admin", async () => {
      config.routeEnv.signIn("user");
      for (const res of await callEveryHandler()) {
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
      }
      expect(db.calls).toHaveLength(0);
    });
  });

  describe(`GET ${config.basePath}`, () => {
    test("returns 400 for invalid query parameters", async () => {
      const res = await config.list.GET(makeRequest(`${listUrl}?limit=101`));
      expect(res.status).toBe(400);
    });

    const listRow = (id: string, slug: string, names: Record<string, string>, count = 0) => ({
      id,
      slug,
      translations: Object.entries(names).map(([language_code, name]) => ({ language_code, name })),
      characters: [{ count }],
    });

    test("returns items with pagination and embedded character counts", async () => {
      db.enqueue(
        table,
        { count: 3 },
        {
          data: [
            listRow(ID_A, "alpha", { fr: "Alpha" }, 2),
            listRow(ID_B, "beta", { fr: "Beta" }, 1),
          ],
        }
      );

      const res = await config.list.GET(makeRequest(`${listUrl}?limit=2`));
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body[listKey]).toEqual([
        {
          id: ID_A,
          slug: "alpha",
          characterCount: 2,
          translations: [{ language_code: "fr", name: "Alpha" }],
        },
        {
          id: ID_B,
          slug: "beta",
          characterCount: 1,
          translations: [{ language_code: "fr", name: "Beta" }],
        },
      ]);
      expect(body.pagination).toEqual({
        currentPage: 1,
        totalPages: 2,
        totalCount: 3,
        limit: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      });
      expect(db.callsFor(table, "range")).toEqual([[0, 1]]);
      expect(String(db.callsFor(table, "select")[1][0])).toContain("characters(count)");
      expect(db.callsFor("characters", "select")).toEqual([]);
    });

    test("sorts by translated name, falling back to another language", async () => {
      db.enqueue(
        table,
        { count: 3 },
        {
          data: [
            listRow(ID_A, "aaa", { en: "Zebra" }),
            listRow(ID_B, "bbb", { en: "Ant" }),
            listRow("00000000-0000-0000-0000-00000000000c", "ccc", { fr: "Mouton" }),
          ],
        }
      );

      const res = await config.list.GET(makeRequest(`${listUrl}?sort_by=name&locale=en`));
      const body = await res.json();

      expect(body[listKey].map((item: { slug: string }) => item.slug)).toEqual([
        "bbb",
        "ccc",
        "aaa",
      ]);
    });

    test("name sort loads every page past the 1000-row response cap", async () => {
      const fullPage = Array.from({ length: 1000 }, (_, i) =>
        listRow(`id-${String(i).padStart(4, "0")}`, `s-${i}`, { en: `B${i}` })
      );
      db.enqueue(
        table,
        { count: 1001 },
        { data: fullPage },
        { data: [listRow("id-last", "last", { en: "A" })] }
      );

      const res = await config.list.GET(makeRequest(`${listUrl}?sort_by=name&locale=en&limit=1`));
      const body = await res.json();

      expect(db.callsFor(table, "range")).toEqual([
        [0, 999],
        [1000, 1999],
      ]);
      expect(body[listKey].map((item: { slug: string }) => item.slug)).toEqual(["last"]);
    });

    test("searches slugs and names in every language", async () => {
      db.enqueue(translationsTable, { data: [{ [foreignKey]: ID_A }, { [foreignKey]: ID_A }] });
      db.enqueue(
        table,
        { count: 1 },
        { data: [listRow(ID_A, "alpha", { fr: "Alpha" })] }
      );

      const res = await config.list.GET(makeRequest(`${listUrl}?search=alp`));

      expect(res.status).toBe(200);
      expect(db.callsFor(translationsTable, "ilike")).toEqual([["name", "%alp%"]]);
      expect(db.callsFor(translationsTable, "eq")).toEqual([]);
      expect(db.callsFor(table, "or")[0]).toEqual([`slug.ilike."%alp%",id.in.(${ID_A})`]);
    });

    test("matches LIKE wildcards in the search literally", async () => {
      db.enqueue(translationsTable, { data: [] });
      db.enqueue(table, { count: 0 }, { data: [] });

      const res = await config.list.GET(
        makeRequest(`${listUrl}?search=${encodeURIComponent("a_%")}`)
      );

      expect(res.status).toBe(200);
      expect(db.callsFor(translationsTable, "ilike")).toEqual([["name", "%a\\_\\%%"]]);
      expect(db.callsFor(table, "ilike")[0]).toEqual(["slug", "%a\\_\\%%"]);
    });

    test("returns 500 when the count query fails", async () => {
      db.enqueue(table, { error: { message: "boom" } });
      const res = await config.list.GET(makeRequest(listUrl));
      expect(res.status).toBe(500);
    });
  });

  describe(`GET ${config.basePath}/[id]`, () => {
    test("returns 404 when the item does not exist", async () => {
      db.enqueue(table, { error: { code: "PGRST116" } });
      const res = await config.detail.GET(makeRequest(detailUrl), ctx());
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: config.notFoundMessage, code: "not_found" });
    });

    test("returns the item with igdbId and character count", async () => {
      db.enqueue(table, { data: row(ID_A, "alpha", { fr: "Alpha", en: "Alpha EN" }) });
      db.enqueue("characters", { count: 4 });

      const res = await config.detail.GET(makeRequest(detailUrl), ctx());
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body[itemKey]).toMatchObject({
        id: ID_A,
        slug: "alpha",
        igdbId: null,
        characterCount: 4,
      });
      expect(body[itemKey].translations).toHaveLength(2);
    });
  });

  runTaxonomyWriteTests(config);
}
