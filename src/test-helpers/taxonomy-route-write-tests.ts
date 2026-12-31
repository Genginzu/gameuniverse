/**
 * Write half of the admin character taxonomy route suite: POST, PUT and
 * DELETE, run against the real handlers with a queue-based Supabase mock.
 */

import { describe, test, expect } from "vitest";
import {
  ID_A,
  VALID_PAYLOAD,
  makeRequest,
  taxonomyFixtures,
  type TaxonomyRouteSuiteConfig,
} from "./taxonomy-route-fixtures";

export function runTaxonomyWriteTests(config: TaxonomyRouteSuiteConfig) {
  const { db, table, translationsTable, foreignKey, itemKey } = config;
  const { listUrl, detailUrl, ctx, row } = taxonomyFixtures(config);

  describe(`POST ${config.basePath}`, () => {
    test.each(["", "a", "A", "1abc", "ab cd"])("rejects invalid slug %j with 400", async (slug) => {
      const res = await config.list.POST(makeRequest(listUrl, "POST", { ...VALID_PAYLOAD, slug }));
      expect(res.status).toBe(400);
    });

    test("rejects missing or empty translations with 400", async () => {
      const missing = await config.list.POST(makeRequest(listUrl, "POST", { slug: "valid" }));
      const empty = await config.list.POST(
        makeRequest(listUrl, "POST", { slug: "valid", translations: [] })
      );
      expect(missing.status).toBe(400);
      expect(empty.status).toBe(400);
    });

    test("creates the item and its translations, returns 201", async () => {
      db.enqueue(table, { data: { id: ID_A, slug: VALID_PAYLOAD.slug } });
      db.enqueue(translationsTable, {});

      const res = await config.list.POST(makeRequest(listUrl, "POST", VALID_PAYLOAD));
      const body = await res.json();

      expect(res.status).toBe(201);
      expect(body[itemKey]).toEqual({
        id: ID_A,
        slug: VALID_PAYLOAD.slug,
        characterCount: 0,
        translations: VALID_PAYLOAD.translations,
      });
      expect(db.callsFor(translationsTable, "insert")).toEqual([
        [VALID_PAYLOAD.translations.map((t) => ({ [foreignKey]: ID_A, ...t }))],
      ]);
    });

    test("returns 409 on duplicate slug", async () => {
      db.enqueue(table, { error: { code: "23505" } });
      const res = await config.list.POST(makeRequest(listUrl, "POST", VALID_PAYLOAD));
      expect(res.status).toBe(409);
      expect((await res.json()).error).toContain("slug already exists");
    });

    test("rolls back the item when translation insert fails", async () => {
      db.enqueue(table, { data: { id: ID_A, slug: VALID_PAYLOAD.slug } }, {});
      db.enqueue(translationsTable, { error: { message: "boom" } });

      const res = await config.list.POST(makeRequest(listUrl, "POST", VALID_PAYLOAD));

      expect(res.status).toBe(500);
      expect(db.callsFor(table, "delete")).toHaveLength(1);
      expect(db.callsFor(table, "eq")).toContainEqual(["id", ID_A]);
    });
  });

  describe(`PUT ${config.basePath}/[id]`, () => {
    test("returns 400 for invalid payload", async () => {
      const res = await config.detail.PUT(
        makeRequest(detailUrl, "PUT", { slug: "", translations: [] }),
        ctx()
      );
      expect(res.status).toBe(400);
    });

    test("returns 404 when the item does not exist", async () => {
      db.enqueue(table, { data: null });
      const res = await config.detail.PUT(makeRequest(detailUrl, "PUT", VALID_PAYLOAD), ctx());
      expect(res.status).toBe(404);
    });

    test("returns 409 on duplicate slug", async () => {
      db.enqueue(table, { data: { id: ID_A } }, { error: { code: "23505" } });
      const res = await config.detail.PUT(makeRequest(detailUrl, "PUT", VALID_PAYLOAD), ctx());
      expect(res.status).toBe(409);
    });

    test("updates slug, upserts translations and returns the item", async () => {
      db.enqueue(
        table,
        { data: { id: ID_A } },
        {},
        { data: row(ID_A, VALID_PAYLOAD.slug, { fr: "Exemple" }) }
      );
      db.enqueue(translationsTable, {});
      db.enqueue("characters", { count: 1 });

      const res = await config.detail.PUT(makeRequest(detailUrl, "PUT", VALID_PAYLOAD), ctx());
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body[itemKey]).toMatchObject({ slug: VALID_PAYLOAD.slug, characterCount: 1 });
      expect(db.callsFor(translationsTable, "upsert")[0][1]).toEqual({
        onConflict: `${foreignKey},language_code`,
      });
    });

    test("removes the translations missing from the payload", async () => {
      db.enqueue(
        table,
        { data: { id: ID_A } },
        {},
        { data: row(ID_A, "fr-only", { fr: "Exemple" }) }
      );
      db.enqueue(translationsTable, {}, {});

      const payload = { slug: "fr-only", translations: [{ language_code: "fr", name: "Exemple" }] };
      const res = await config.detail.PUT(makeRequest(detailUrl, "PUT", payload), ctx());

      expect(res.status).toBe(200);
      expect(db.callsFor(translationsTable, "delete")).toHaveLength(1);
      expect(db.callsFor(translationsTable, "eq")).toContainEqual([foreignKey, ID_A]);
      expect(db.callsFor(translationsTable, "not")).toEqual([["language_code", "in", '("fr")']]);
    });

    test("returns 500 when removing stale translations fails", async () => {
      db.enqueue(table, { data: { id: ID_A } }, {});
      db.enqueue(translationsTable, {}, { error: { message: "boom" } });

      const res = await config.detail.PUT(makeRequest(detailUrl, "PUT", VALID_PAYLOAD), ctx());
      expect(res.status).toBe(500);
    });
  });

  describe(`DELETE ${config.basePath}/[id]`, () => {
    test("returns 404 when the item does not exist", async () => {
      db.enqueue(table, { data: null });
      const res = await config.detail.DELETE(makeRequest(detailUrl, "DELETE"), ctx());
      expect(res.status).toBe(404);
    });

    test("deletes the item in one statement and reports affected characters", async () => {
      db.enqueue(table, { data: { id: ID_A } }, {});
      db.enqueue("characters", { count: 3 });

      const res = await config.detail.DELETE(makeRequest(detailUrl, "DELETE"), ctx());

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ success: true, characterCount: 3 });
      // Translations go through ON DELETE CASCADE, never as a separate first step.
      const deletes = db.calls.filter((c) => c.method === "delete").map((c) => c.table);
      expect(deletes).toEqual([table]);
    });

    test("returns 500 when the delete fails", async () => {
      db.enqueue(table, { data: { id: ID_A } }, { error: { message: "boom" } });
      db.enqueue("characters", { count: 0 });

      const res = await config.detail.DELETE(makeRequest(detailUrl, "DELETE"), ctx());
      expect(res.status).toBe(500);
    });
  });
}
