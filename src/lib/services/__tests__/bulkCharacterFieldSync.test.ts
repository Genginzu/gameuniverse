import { describe, it, expect, vi, beforeEach } from "vitest";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import type { BulkImportClient } from "@/lib/services/admin-bulk-import/gameFieldGaps";

const { rawQuery } = vi.hoisted(() => ({ rawQuery: vi.fn() }));
vi.mock("@/lib/services/igdbService", () => ({
  IGDBService: {
    rawQuery,
    buildImageUrl: (imageId: string, size: string) => `https://img/t_${size}/${imageId}.jpg`,
  },
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const { syncCharacterField } = await import("@/lib/services/bulkCharacterFieldSync");

const db = createSupabaseQueryMock();
const client = db.client as unknown as BulkImportClient;

const igdbAnswer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("syncCharacterField image", () => {
  beforeEach(() => {
    db.reset();
    rawQuery.mockReset();
  });

  it("stores the mug shot only where the image is still empty", async () => {
    rawQuery.mockResolvedValue(igdbAnswer(200, [{ mug_shot: { image_id: "abc" } }]));

    const result = await syncCharacterField(client, "c1", 5, "image");

    expect(result).toEqual({ success: true, value: "https://img/t_cover_big/abc.jpg" });
    expect(db.callsFor("characters", "update")).toEqual([
      [{ main_image: "https://img/t_cover_big/abc.jpg" }],
    ]);
    expect(db.callsFor("characters", "is")).toEqual([["main_image", null]]);
  });

  it("reports no value when IGDB has no mug shot", async () => {
    rawQuery.mockResolvedValue(igdbAnswer(200, [{}]));

    const result = await syncCharacterField(client, "c1", 5, "image");

    expect(result).toEqual({ success: true, value: null });
    expect(db.callsFor("characters", "update")).toHaveLength(0);
  });

  it("fails instead of reporting no value when IGDB answers an error status", async () => {
    rawQuery.mockResolvedValue(igdbAnswer(401, { message: "unauthorized" }));

    const result = await syncCharacterField(client, "c1", 5, "image");

    expect(result).toEqual({ success: false, error: "IGDB HTTP 401" });
    expect(db.callsFor("characters", "update")).toHaveLength(0);
  });

  it("fails when IGDB is unavailable", async () => {
    rawQuery.mockRejectedValue(new Error("IGDB unavailable"));

    const result = await syncCharacterField(client, "c1", 5, "image");

    expect(result).toEqual({ success: false, error: "IGDB unavailable" });
  });

  it("fails when the image cannot be saved", async () => {
    rawQuery.mockResolvedValue(igdbAnswer(200, [{ mug_shot: { image_id: "abc" } }]));
    db.enqueue("characters", { error: { message: "permission denied" } });

    const result = await syncCharacterField(client, "c1", 5, "image");

    expect(result.success).toBe(false);
    expect(result.error).toContain("permission denied");
  });
});
