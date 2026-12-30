import { describe, expect, it } from "vitest";

import { mergeGameLinkCandidates } from "@/lib/services/library-sync/gameLinkSearch";
import type { IGDBSearchResult } from "@/types/igdb";
import type { GameLinkCandidate } from "@/types/library-sync";

function local(id: string, name: string, igdbId: number | null) {
  const candidate: GameLinkCandidate = {
    source: "local",
    gameId: id,
    igdbId,
    name,
    slug: id,
    coverUrl: null,
    releaseYear: null,
    developer: null,
  };
  return { candidate, titles: [name] };
}

const igdb = (id: number, name: string): IGDBSearchResult => ({ id, name, slug: `g-${id}` });

describe("mergeGameLinkCandidates", () => {
  it("puts the exact title first, whatever its source", () => {
    const result = mergeGameLinkCandidates(
      "Rust",
      [local("trust", "Trust", 10)],
      [igdb(20, "Rusty Lake"), igdb(30, "Rust")]
    );
    expect(result.map((g) => g.name)).toEqual(["Rust", "Rusty Lake", "Trust"]);
    expect(result[0]).toMatchObject({ source: "igdb", igdbId: 30, gameId: null });
  });

  it("lists an IGDB game already on the site once, as the site game", () => {
    const result = mergeGameLinkCandidates("Rust", [local("rust", "Rust", 30)], [igdb(30, "Rust")]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ source: "local", gameId: "rust" });
  });

  it("puts the site game first on an equal match", () => {
    const result = mergeGameLinkCandidates(
      "Rust",
      [local("rust", "Rust", null)],
      [igdb(30, "Rust")]
    );
    expect(result.map((g) => g.source)).toEqual(["local", "igdb"]);
  });

  it("keeps every match, without a cap", () => {
    const many = Array.from({ length: 1200 }, (_, i) => igdb(i + 1, `Rust ${i}`));
    expect(mergeGameLinkCandidates("Rust", [], many)).toHaveLength(1200);
  });
});
