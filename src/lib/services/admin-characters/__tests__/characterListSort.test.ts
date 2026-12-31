import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  findCharacterIdsByTranslation,
  pickListTranslation,
  type ListTranslation,
} from "@/lib/services/admin-characters/characterListSort";

const tr = (language_code: string, name: string, role: string | null = null): ListTranslation => ({
  language_code,
  name,
  role,
});

interface FakeRow {
  id: string;
  character_translations: ListTranslation[];
}

/** Minimal PostgREST chain: select -> ilike? -> order -> range, paged like the real API. */
function fakeDb(rows: FakeRow[]) {
  const ilike = vi.fn();
  const db = {
    from: () => {
      const chain = {
        select: () => chain,
        ilike: (...args: unknown[]) => {
          ilike(...args);
          return chain;
        },
        order: () => chain,
        range: async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }),
      };
      return chain;
    },
  };
  return { db: db as unknown as SupabaseClient, ilike };
}

const baseOptions = { search: "", ascending: true, locale: "fr", offset: 0, limit: 20 };

describe("pickListTranslation", () => {
  it("prefers the locale, then English, then any named translation", () => {
    expect(pickListTranslation([tr("en", "Triss"), tr("fr", "Triss FR")], "fr")?.name).toBe(
      "Triss FR"
    );
    expect(pickListTranslation([tr("de", "Triss DE"), tr("en", "Triss")], "fr")?.name).toBe(
      "Triss"
    );
    expect(pickListTranslation([tr("de", "Triss DE")], "fr")?.name).toBe("Triss DE");
  });

  it("skips an empty-named translation in the requested locale", () => {
    expect(pickListTranslation([tr("fr", ""), tr("en", "Triss")], "fr")?.name).toBe("Triss");
  });

  it("returns null without translations", () => {
    expect(pickListTranslation([], "fr")).toBeNull();
  });
});

describe("findCharacterIdsByTranslation", () => {
  const rows: FakeRow[] = [
    { id: "c", character_translations: [tr("en", "Zelda", "Princess")] },
    { id: "a", character_translations: [tr("en", "ezio", null)] },
    { id: "b", character_translations: [tr("en", "Aloy", "Hunter")] },
  ];

  it("orders by name, case-insensitively, in both directions", async () => {
    const { db } = fakeDb(rows);
    const asc = await findCharacterIdsByTranslation(db, { ...baseOptions, field: "name" });
    const desc = await findCharacterIdsByTranslation(db, {
      ...baseOptions,
      field: "name",
      ascending: false,
    });

    expect(asc).toEqual({ ids: ["b", "a", "c"], totalCount: 3 });
    expect(desc.ids).toEqual(["c", "a", "b"]);
  });

  it("puts characters without a role last whatever the direction", async () => {
    const { db } = fakeDb(rows);
    const asc = await findCharacterIdsByTranslation(db, { ...baseOptions, field: "role" });
    const desc = await findCharacterIdsByTranslation(db, {
      ...baseOptions,
      field: "role",
      ascending: false,
    });

    expect(asc.ids).toEqual(["b", "c", "a"]);
    expect(desc.ids).toEqual(["c", "b", "a"]);
  });

  it("returns only the requested page but counts every match", async () => {
    const { db } = fakeDb(rows);
    const page = await findCharacterIdsByTranslation(db, {
      ...baseOptions,
      field: "name",
      offset: 1,
      limit: 1,
    });

    expect(page).toEqual({ ids: ["a"], totalCount: 3 });
  });

  it("scans past the 1000-row response cap", async () => {
    const many: FakeRow[] = Array.from({ length: 1500 }, (_, i) => ({
      id: `id-${String(i).padStart(4, "0")}`,
      character_translations: [tr("en", `Name ${String(1499 - i).padStart(4, "0")}`)],
    }));
    const { db } = fakeDb(many);
    const page = await findCharacterIdsByTranslation(db, {
      ...baseOptions,
      field: "name",
      limit: 1,
    });

    expect(page).toEqual({ ids: ["id-1499"], totalCount: 1500 });
  });

  it("filters on the translated name when searching", async () => {
    const { db, ilike } = fakeDb(rows);
    await findCharacterIdsByTranslation(db, { ...baseOptions, field: "name", search: "zel" });

    expect(ilike).toHaveBeenCalledWith("character_translations.name", "%zel%");
  });
});
