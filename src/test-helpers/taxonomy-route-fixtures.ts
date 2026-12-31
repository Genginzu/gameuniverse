/**
 * Fixtures shared by the admin character taxonomy route tests (genders,
 * species): suite config, ids, payload and request builders.
 */

import type { NextRequest } from "next/server";
import type { SupabaseQueryMock } from "./supabase-query-mock";
import type { TestRouteEnvironment } from "./route-environment";

type ListHandler = (request: NextRequest) => Promise<Response>;
type DetailHandler = (
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) => Promise<Response>;

export interface TaxonomyRouteSuiteConfig {
  basePath: string;
  table: string;
  translationsTable: string;
  foreignKey: string;
  listKey: string;
  itemKey: string;
  notFoundMessage: string;
  db: SupabaseQueryMock;
  /** From `useTestRouteEnvironment({ signedInAs: "admin" })`. */
  routeEnv: TestRouteEnvironment;
  list: { GET: ListHandler; POST: ListHandler };
  detail: { GET: DetailHandler; PUT: DetailHandler; DELETE: DetailHandler };
}

export const ID_A = "00000000-0000-0000-0000-00000000000a";
export const ID_B = "00000000-0000-0000-0000-00000000000b";
export const VALID_PAYLOAD = {
  slug: "sample-slug",
  translations: [
    { language_code: "fr", name: "Exemple" },
    { language_code: "en", name: "Sample" },
  ],
};

export function makeRequest(url: string, method = "GET", body?: unknown): NextRequest {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  return new Request(url, init) as unknown as NextRequest;
}

/** URLs, route context and row builder derived from one suite config. */
export function taxonomyFixtures(config: TaxonomyRouteSuiteConfig) {
  const { translationsTable, foreignKey } = config;
  const listUrl = `http://localhost${config.basePath}`;
  const detailUrl = `${listUrl}/${ID_A}`;
  const ctx = (id = ID_A) => ({ params: Promise.resolve({ id }) });

  const row = (id: string, slug: string, names: Record<string, string>) => ({
    id,
    slug,
    igdb_id: null,
    [translationsTable]: Object.entries(names).map(([language_code, name]) => ({
      [foreignKey]: id,
      language_code,
      name,
    })),
  });

  return { listUrl, detailUrl, ctx, row };
}
