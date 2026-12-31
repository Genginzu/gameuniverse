/**
 * Pure building blocks of the webhook review policy: how a field value is
 * represented for comparison and display, and what to do with it.
 *
 * Policy (games update webhooks):
 *  - IGDB sends nothing for a field -> local data is kept (never wiped).
 *  - The local field is empty -> the IGDB value is written automatically.
 *  - IGDB keeps every local item and adds new ones (7 -> 8 screenshots,
 *    one more genre) -> written automatically.
 *  - IGDB drops or replaces local data -> the field waits for an admin ("review").
 *  - Volatile fields (IGDB rating, similar games) are refreshed without review.
 *
 * No imports: the module is shared with the bun test suite.
 */

export interface FieldValue {
  /** Order-independent identity of the value, used for comparison. */
  keys: string[];
  /** Human-readable value shown in the admin diff (null for counted lists). */
  display: string | null;
  /** Number of items for list fields. */
  count: number;
}

export type FieldDecision = "unchanged" | "filled" | "review" | "kept" | "overwritten";

export interface DecisionInput {
  /** Value sent by IGDB; undefined when the payload does not carry the field. */
  incoming: FieldValue | undefined;
  local: FieldValue;
  hasOverride: boolean;
  forced: boolean;
  /** Stats refreshed on every update (no review). */
  volatile?: boolean;
}

export const EMPTY_VALUE: FieldValue = { keys: [], display: null, count: 0 };

export function isEmptyValue(value: FieldValue | undefined): boolean {
  return !value || value.keys.length === 0;
}

function sameKeys(a: FieldValue, b: FieldValue): boolean {
  if (a.keys.length !== b.keys.length) return false;
  const left = [...a.keys].sort();
  const right = [...b.keys].sort();
  return left.every((key, index) => key === right[index]);
}

/** True when `incoming` holds every local item (pure addition). */
function keepsAllLocal(incoming: FieldValue, local: FieldValue): boolean {
  const incomingKeys = new Set(incoming.keys);
  return local.keys.every((key) => incomingKeys.has(key));
}

export function decideField({
  incoming,
  local,
  hasOverride,
  forced,
  volatile = false,
}: DecisionInput): FieldDecision {
  if (!incoming || isEmptyValue(incoming)) return "kept";
  if (sameKeys(incoming, local)) return "unchanged";
  if (forced) return "overwritten";
  if (hasOverride) return "review";
  if (isEmptyValue(local) || volatile || keepsAllLocal(incoming, local)) return "filled";
  return "review";
}

/** True when the decision writes the IGDB value to the game. */
export function isWriteDecision(decision: FieldDecision): boolean {
  return decision === "filled" || decision === "overwritten";
}

export function textValue(raw: unknown): FieldValue {
  if (typeof raw !== "string" && typeof raw !== "number") return EMPTY_VALUE;
  const text = String(raw).trim();
  if (text === "") return EMPTY_VALUE;
  return { keys: [text], display: text, count: 1 };
}

/** Named list (genres, platforms...): identity by key, display by name. */
export function namedListValue(
  items: Array<{ key: string; name?: string | null }>,
  showNames = true
): FieldValue {
  const unique = new Map<string, string>();
  for (const item of items) {
    if (item.key && !unique.has(item.key)) unique.set(item.key, item.name || item.key);
  }
  if (unique.size === 0) return EMPTY_VALUE;
  const names = [...unique.values()].sort((a, b) => a.localeCompare(b));
  return {
    keys: [...unique.keys()],
    display: showNames ? names.join(", ") : null,
    count: unique.size,
  };
}

/** Counted list (screenshots, similar games...): only the number is displayed. */
export function countedListValue(keys: string[]): FieldValue {
  return namedListValue(
    keys.map((key) => ({ key })),
    false
  );
}

const IGDB_IMAGE_ID = /\/igdb\/image\/upload\/t_[^/]+\/([^/.]+)\.(?:jpg|png|webp)/;

/** IGDB image id of a stored URL, or the URL itself for non-IGDB images. */
export function imageKey(url: string): string {
  return url.match(IGDB_IMAGE_ID)?.[1] ?? url;
}

export function imageValue(url: string | null | undefined): FieldValue {
  if (!url) return EMPTY_VALUE;
  return { keys: [imageKey(url)], display: url, count: 1 };
}

export function imageListValue(urls: string[]): FieldValue {
  return countedListValue(urls.filter(Boolean).map(imageKey));
}

const YOUTUBE_ID = /(?:v=|youtu\.be\/|\/vi\/)([\w-]{6,})/;

export function videoKey(url: string): string {
  return url.match(YOUTUBE_ID)?.[1] ?? url;
}
