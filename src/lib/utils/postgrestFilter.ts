/**
 * Helpers to put user input inside PostgREST filter strings (`.or(...)`).
 *
 * PostgREST reserves `,` `.` `:` `(` `)` in filter values: interpolating a raw
 * search term lets the caller add their own clauses (`zzz,code.like.*`) or
 * break the query. A double-quoted value is read literally; `\` and `"` are
 * escaped with a backslash inside the quotes.
 */
export function quoteFilterValue(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Escapes the LIKE wildcards (`%`, `_`) and `\` so a search term matches literally. */
export function escapeLikeWildcards(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** `col1.ilike."%term%",col2.ilike."%term%"` for a case-insensitive "contains" search. */
export function ilikeAnyFilter(columns: readonly string[], search: string): string {
  const pattern = quoteFilterValue(`%${search.trim()}%`);
  return columns.map((column) => `${column}.ilike.${pattern}`).join(",");
}

/** A PostgREST filter builder supporting the `or` / `ilike` filters used by admin searches. */
export interface SearchableQuery<Q> {
  or(filters: string): Q;
  ilike(column: string, pattern: string): Q;
}
