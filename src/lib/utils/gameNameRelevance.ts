/**
 * Relevance ranking of game names against a free-text query, used where a raw
 * "name contains" search returns many loose matches ("Rust" also matches
 * "Trust" or "Crusader Kings") and the exact title must come first.
 */

/** Lowercase, accent-free, punctuation collapsed to single spaces. */
export function normalizeGameName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Rank tiers, lowest is best. */
const TIER = {
  exact: 0,
  prefixWord: 1,
  prefix: 2,
  phraseWord: 3,
  allWords: 4,
  allWordPrefixes: 5,
  contains: 6,
  loose: 7,
} as const;

function words(value: string): string[] {
  return value.split(" ").filter(Boolean);
}

/** Tier of `name` for `query` (both raw); lower means more relevant. */
export function gameNameRelevanceTier(name: string, query: string): number {
  const n = normalizeGameName(name);
  const q = normalizeGameName(query);
  if (!q) return TIER.loose;
  if (n === q) return TIER.exact;
  if (n.startsWith(`${q} `)) return TIER.prefixWord;
  if (n.startsWith(q)) return TIER.prefix;
  if (` ${n} `.includes(` ${q} `)) return TIER.phraseWord;

  const nameWords = words(n);
  const queryWords = words(q);
  if (queryWords.every((w) => nameWords.includes(w))) return TIER.allWords;
  if (queryWords.every((w) => nameWords.some((nw) => nw.startsWith(w)))) {
    return TIER.allWordPrefixes;
  }
  if (n.includes(q)) return TIER.contains;
  return TIER.loose;
}

/** Comparison key for one candidate: best tier across its names, then shortest name. */
export interface RelevanceKey {
  tier: number;
  length: number;
  name: string;
}

export function relevanceKey(names: readonly string[], query: string): RelevanceKey {
  let best: RelevanceKey = { tier: Number.POSITIVE_INFINITY, length: 0, name: "" };
  for (const name of names) {
    const key = { tier: gameNameRelevanceTier(name, query), length: name.length, name };
    if (compareRelevanceKeys(key, best) < 0) best = key;
  }
  return best;
}

export function compareRelevanceKeys(a: RelevanceKey, b: RelevanceKey): number {
  return a.tier - b.tier || a.length - b.length || a.name.localeCompare(b.name);
}
