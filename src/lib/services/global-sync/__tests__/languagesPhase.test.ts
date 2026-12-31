import { describe, test, expect, vi, beforeEach } from "vitest";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import type { GlobalSyncClient } from "@/lib/services/global-sync/phaseBatch";

const db = createSupabaseQueryMock();
const mocks = vi.hoisted(() => ({ getLanguagesBatch: vi.fn() }));

vi.mock("@/lib/services/igdbService", () => ({
  IGDBService: { getLanguagesBatch: mocks.getLanguagesBatch },
}));

const { syncLanguagesBatch } = await import("@/lib/services/global-sync/languagesPhase");

const ENTRY = { id: 1, igdb_id: 100, name: "Yakuza", matched_game_id: "game-1" };
const client = db.client as unknown as GlobalSyncClient;

function support(locale: string, name: string, type: string) {
  return { language: { locale, name, native_name: name }, language_support_type: { name: type } };
}

function igdbAnswers(languageSupports: ReturnType<typeof support>[]) {
  mocks.getLanguagesBatch.mockResolvedValue(
    new Map([[ENTRY.igdb_id, { id: ENTRY.igdb_id, language_supports: languageSupports }]])
  );
}

beforeEach(() => {
  db.reset();
  mocks.getLanguagesBatch.mockReset();
});

describe("syncLanguagesBatch", () => {
  test("stores simplified and traditional Chinese as separate languages", async () => {
    db.enqueue("igdb_global_sync", { data: [ENTRY] }, {}, { count: 0 });
    db.enqueue(
      "supported_languages",
      {},
      {
        data: [
          { code: "zh-Hans", name: "Chinese (Simplified)" },
          { code: "zh-Hant", name: "Chinese (Traditional)" },
        ],
      }
    );
    igdbAnswers([
      support("zh-CN", "Chinese (Simplified)", "Audio"),
      support("zh-TW", "Chinese (Traditional)", "Subtitles"),
    ]);

    const result = await syncLanguagesBatch(client);

    expect(result).toMatchObject({ status: "ok", results: [{ success: true }] });
    expect(db.callsFor("game_languages", "insert")).toEqual([
      [
        [
          expect.objectContaining({
            language_code: "zh-Hans",
            has_audio: true,
            has_subtitles: false,
          }),
          expect.objectContaining({
            language_code: "zh-Hant",
            has_audio: false,
            has_subtitles: true,
          }),
        ],
      ],
    ]);
    expect(db.callsFor("igdb_global_sync", "update")).toEqual([[{ is_languages_synced: true }]]);
  });

  test("keeps the local languages of a game IGDB lists none for", async () => {
    db.enqueue("igdb_global_sync", { data: [ENTRY] }, {}, { count: 0 });
    igdbAnswers([]);

    await syncLanguagesBatch(client);

    expect(db.callsFor("game_languages", "delete")).toEqual([]);
    expect(db.callsFor("igdb_global_sync", "update")).toEqual([[{ is_languages_synced: true }]]);
  });

  test("stops the run and leaves the entry pending when the insert fails", async () => {
    db.enqueue("igdb_global_sync", { data: [ENTRY] });
    db.enqueue(
      "supported_languages",
      {},
      { data: [{ code: "pt-BR", name: "Brazilian Portuguese" }] }
    );
    db.enqueue("game_languages", {}, { error: { message: "insert failed" } });
    igdbAnswers([support("pt-BR", "Portuguese (Brazil)", "Interface")]);

    await expect(syncLanguagesBatch(client)).rejects.toThrow("Failed to replace game languages");
    expect(db.callsFor("igdb_global_sync", "update")).toEqual([]);
  });
});
