import { describe, expect, it } from "vitest";

import {
  GLOBAL_SYNC_STEPS,
  PENDING_STEPS_FILTER,
  completedStepCount,
  isGlobalSyncEntryDone,
  type GlobalSyncStepFlags,
} from "@/lib/utils/globalSyncSteps";

const allSteps = (value: boolean | null): GlobalSyncStepFlags =>
  Object.fromEntries(GLOBAL_SYNC_STEPS.map((step) => [step.column, value]));

describe("isGlobalSyncEntryDone", () => {
  it("is done when the game is linked and every step is green", () => {
    expect(isGlobalSyncEntryDone({ ...allSteps(true), matched_game_id: "g1" })).toBe(true);
  });

  it("is not done while one step is missing or null", () => {
    const entry = { ...allSteps(true), is_videos_synced: null, matched_game_id: "g1" };
    expect(isGlobalSyncEntryDone(entry)).toBe(false);
    expect(completedStepCount(entry)).toBe(GLOBAL_SYNC_STEPS.length - 1);
  });

  it("is not done without a linked game", () => {
    expect(isGlobalSyncEntryDone({ ...allSteps(true), matched_game_id: null })).toBe(false);
  });
});

describe("PENDING_STEPS_FILTER", () => {
  it("matches an unlinked game or any step not true", () => {
    const clauses = PENDING_STEPS_FILTER.split(",");
    expect(clauses).toContain("matched_game_id.is.null");
    for (const step of GLOBAL_SYNC_STEPS) expect(clauses).toContain(`${step.column}.not.is.true`);
  });
});
