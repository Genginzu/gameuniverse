import { describe, it, expect } from "vitest";
import { secondsToHours } from "../../../scripts/igdb-import/games/stats-importer";

describe("secondsToHours", () => {
  it("converts seconds to hours rounded to one decimal", () => {
    expect(secondsToHours(5400)).toBe(1.5);
    expect(secondsToHours(4000)).toBe(1.1);
  });

  it("returns null for missing, zero or NaN durations", () => {
    expect(secondsToHours(undefined)).toBeNull();
    expect(secondsToHours(null)).toBeNull();
    expect(secondsToHours(0)).toBeNull();
    expect(secondsToHours(NaN)).toBeNull();
  });
});
