import { describe, expect, it } from "vitest";

import {
  compareRelevanceKeys,
  gameNameRelevanceTier,
  normalizeGameName,
  relevanceKey,
} from "@/lib/utils/gameNameRelevance";

describe("normalizeGameName", () => {
  it("lowercases, strips accents and collapses punctuation", () => {
    expect(normalizeGameName("  Pokémon: Épée!! ")).toBe("pokemon epee");
  });
});

describe("gameNameRelevanceTier", () => {
  it("orders exact, word prefix, prefix, whole word and substring matches", () => {
    const tiers = ["Rust", "Rust Console Edition", "Rusty Lake", "Fallout Rust", "Trust"].map(
      (name) => gameNameRelevanceTier(name, "rust")
    );
    expect(tiers).toEqual([...tiers].sort((a, b) => a - b));
    expect(new Set(tiers).size).toBe(tiers.length);
  });

  it("matches exactly regardless of case and punctuation", () => {
    expect(gameNameRelevanceTier("Half-Life", "half life")).toBe(0);
  });

  it("ranks names holding every query word above loose matches", () => {
    expect(gameNameRelevanceTier("Quest for the Dragon", "dragon quest")).toBeLessThan(
      gameNameRelevanceTier("Dragonquest", "dragon quest")
    );
  });
});

describe("relevanceKey", () => {
  it("keeps the best of several titles", () => {
    expect(relevanceKey(["Rouille", "Rust"], "rust").name).toBe("Rust");
  });

  it("sorts the exact title first among loose matches", () => {
    const names = ["Trust", "Rusty Lake Hotel", "Crusader Kings", "Rust", "Rust Console Edition"];
    const sorted = [...names].sort((a, b) =>
      compareRelevanceKeys(relevanceKey([a], "Rust"), relevanceKey([b], "Rust"))
    );
    expect(sorted.slice(0, 3)).toEqual(["Rust", "Rust Console Edition", "Rusty Lake Hotel"]);
  });
});
