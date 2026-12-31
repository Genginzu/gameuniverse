import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });
let mockSupabaseFrom: any;

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: () =>
    Promise.resolve({
      from: (t: string) => mockSupabaseFrom?.(t) ?? {},
    }),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

const { GET, PUT, DELETE: DELETE_HANDLER } = await import("@/app/api/admin/roles/[slug]/route");

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as any;
}

function makeParams(slug: string) {
  return { params: Promise.resolve({ slug }) };
}

function supaChain(result: { data?: any; error?: any; count?: number }) {
  const c: any = new Proxy(
    {},
    {
      get: (_, prop) => {
        if (prop === "then") return (resolve: any) => resolve(result);
        return () => c;
      },
    }
  );
  return c;
}

/** Like supaChain, but records each `table.method(args)` call in `calls`. */
function recordingChain(
  table: string,
  calls: Array<{ table: string; method: string; args: unknown[] }>,
  result: { data?: any; error?: any; count?: number }
) {
  const c: any = new Proxy(
    {},
    {
      get: (_, prop) => {
        if (prop === "then") return (resolve: any) => resolve(result);
        return (...args: unknown[]) => {
          calls.push({ table, method: String(prop), args });
          return c;
        };
      },
    }
  );
  return c;
}

beforeEach(() => {
  mockSupabaseFrom = undefined;
});

describe("GET /api/admin/roles/[slug]", () => {
  test("returns 401 when signed out", async () => {
    routeEnv.signOut();
    const res = await GET(
      makeRequest("http://localhost/api/admin/roles/protagonist"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(401);
  });

  test("returns 403 when not admin", async () => {
    routeEnv.signIn("user");
    const res = await GET(
      makeRequest("http://localhost/api/admin/roles/protagonist"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
  });

  test("returns role by slug", async () => {
    const roleRow = {
      id: "r1",
      slug: "protagonist",
      character_role_translations: [
        { role_id: "r1", language_code: "fr", name: "Protagoniste", description: "Héros" },
      ],
    };

    mockSupabaseFrom = (table: string) => {
      if (table === "character_roles") return supaChain({ data: roleRow, error: null });
      if (table === "character_character_roles") return supaChain({ count: 5, error: null });
      return supaChain({ data: [], error: null });
    };

    const res = await GET(
      makeRequest("http://localhost/api/admin/roles/protagonist"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.role.slug).toBe("protagonist");
    expect(json.role.characterCount).toBe(5);
    expect(json.role.translations).toHaveLength(1);
    expect(json.role.translations[0].name).toBe("Protagoniste");
  });

  test("returns 404 when role not found", async () => {
    mockSupabaseFrom = () => supaChain({ data: null, error: { code: "PGRST116" } });

    const res = await GET(makeRequest("http://localhost/api/admin/roles/nope"), makeParams("nope"));
    expect(res.status).toBe(404);
  });
});

describe("PUT /api/admin/roles/[slug]", () => {
  test("returns 403 when not admin", async () => {
    routeEnv.signIn("user");
    const res = await PUT(
      makeRequest("http://localhost/api/admin/roles/protagonist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ translations: [] }),
      }),
      makeParams("protagonist")
    );
    expect(res.status).toBe(403);
  });

  test("returns 400 for invalid body", async () => {
    const res = await PUT(
      makeRequest("http://localhost/api/admin/roles/protagonist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ translations: [] }),
      }),
      makeParams("protagonist")
    );
    expect(res.status).toBe(400);
  });

  test("upserts named languages and deletes the ones cleared", async () => {
    const calls: Array<{ table: string; method: string; args: unknown[] }> = [];
    const roleRow = { id: "r1", slug: "protagonist", character_role_translations: [] };
    mockSupabaseFrom = (table: string) =>
      recordingChain(table, calls, {
        data: table === "character_roles" ? roleRow : null,
        error: null,
        count: 0,
      });

    const res = await PUT(
      makeRequest("http://localhost/api/admin/roles/protagonist", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          translations: [
            { language_code: "fr", name: "Protagoniste", description: "" },
            { language_code: "en", name: "", description: "" },
          ],
        }),
      }),
      makeParams("protagonist")
    );
    expect(res.status).toBe(200);

    const translationCalls = calls.filter((c) => c.table === "character_role_translations");
    expect(translationCalls.find((c) => c.method === "upsert")?.args[0]).toEqual([
      { role_id: "r1", language_code: "fr", name: "Protagoniste", description: null },
    ]);
    expect(translationCalls.some((c) => c.method === "delete")).toBe(true);
    expect(translationCalls.find((c) => c.method === "in")?.args).toEqual([
      "language_code",
      ["en"],
    ]);
  });
});

describe("DELETE /api/admin/roles/[slug]", () => {
  test("force-deletes a used role with a single delete on character_roles", async () => {
    const calls: Array<{ table: string; method: string; args: unknown[] }> = [];
    mockSupabaseFrom = (table: string) =>
      recordingChain(table, calls, {
        data: table === "character_roles" ? { id: "r1", slug: "protagonist" } : null,
        error: null,
        count: 3,
      });

    const res = await DELETE_HANDLER(
      makeRequest("http://localhost/api/admin/roles/protagonist?force=true"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(200);
    const deletes = calls.filter((c) => c.method === "delete").map((c) => c.table);
    expect(deletes).toEqual(["character_roles"]);
  });

  test("refuses to delete a used role without force", async () => {
    mockSupabaseFrom = (table: string) =>
      supaChain({
        data: table === "character_roles" ? { id: "r1", slug: "protagonist" } : null,
        error: null,
        count: 3,
      });

    const res = await DELETE_HANDLER(
      makeRequest("http://localhost/api/admin/roles/protagonist"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(409);
  });
  test("returns 403 when not admin", async () => {
    routeEnv.signIn("user");
    const res = await DELETE_HANDLER(
      makeRequest("http://localhost/api/admin/roles/protagonist"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(403);
  });

  test("returns 404 when role not found", async () => {
    mockSupabaseFrom = () => supaChain({ data: null, error: { code: "PGRST116" } });

    const res = await DELETE_HANDLER(
      makeRequest("http://localhost/api/admin/roles/nope"),
      makeParams("nope")
    );
    expect(res.status).toBe(404);
  });

  test("deletes role successfully", async () => {
    mockSupabaseFrom = (table: string) => {
      if (table === "character_roles")
        return supaChain({ data: { id: "r1", slug: "protagonist" }, error: null });
      if (table === "character_character_roles") return supaChain({ count: 0, error: null });
      if (table === "character_role_translations") return supaChain({ error: null });
      return supaChain({ error: null });
    };

    const res = await DELETE_HANDLER(
      makeRequest("http://localhost/api/admin/roles/protagonist"),
      makeParams("protagonist")
    );
    expect(res.status).toBe(200);
    expect((await res.json()).success).toBe(true);
  });
});
