import { describe, it, expect } from "vitest";

import {
  GLOBAL_SYNC_FIRST_YEAR,
  globalSyncYears,
  releaseYearRange,
} from "@/lib/utils/igdbReleaseYear";

describe("releaseYearRange", () => {
  it("covers the whole UTC year in seconds", () => {
    expect(releaseYearRange(2024)).toEqual({ start: 1704067200, end: 1735689600 });
  });
});

describe("globalSyncYears", () => {
  it("lists next year down to the first supported year", () => {
    const years = globalSyncYears(new Date("2026-04-17T00:00:00Z"));

    expect(years[0]).toBe(2027);
    expect(years.at(-1)).toBe(GLOBAL_SYNC_FIRST_YEAR);
    expect(years).toHaveLength(2027 - GLOBAL_SYNC_FIRST_YEAR + 1);
  });
});
