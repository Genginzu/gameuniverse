/** Client, result shapes and helpers shared by the admin age-classification services. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { tableByName } from "@/lib/utils/tableByName";

export type AgeClassificationClient = SupabaseClient<Database>;

/** A database failure the route answers with `{ error: message }` and status 500. */
export interface Failed {
  status: "failed";
  message: string;
}

export const failed = (message: string): Failed => ({ status: "failed", message });

/**
 * Exact row count of `table` per value of `column`. One head count per key:
 * fetching the rows and counting them in JS stops at PostgREST's 1000-row cap.
 */
export async function countRowsPerKey(
  supabase: AgeClassificationClient,
  table: string,
  column: string,
  keys: string[]
): Promise<Record<string, number>> {
  const counts = await Promise.all(
    keys.map(async (key) => {
      const { count } = await tableByName(supabase, table)
        .select(column, { count: "exact", head: true })
        .eq(column, key);
      return [key, count ?? 0] as const;
    })
  );
  return Object.fromEntries(counts);
}

/**
 * PostgREST `in` list for `.not(column, "in", ...)`. Language codes are
 * validated as two lowercase letters, so they need no quoting.
 */
export const inList = (values: string[]) => `(${values.join(",")})`;
