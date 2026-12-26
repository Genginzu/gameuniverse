import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedTable } from "@/lib/utils/untypedTable";

interface UsageReference {
  table: string;
  column: string;
}

/** Where a reference entity lives and which tables point at it (admin "in use" checks). */
export interface AdminUsageSpec {
  table: string;
  keyColumn: string;
  param: string;
  refColumn?: string;
  references: UsageReference[];
}

/**
 * Counts the rows referencing the entity whose `keyColumn` equals `key`.
 * Returns null when the entity does not exist; throws on a query error.
 */
export async function countAdminUsage(
  supabase: SupabaseClient,
  spec: AdminUsageSpec,
  key: string
): Promise<number | null> {
  const refColumn = spec.refColumn ?? "id";
  const { data: entity, error: lookupError } = await untypedTable(supabase, spec.table)
    .select(refColumn)
    .eq(spec.keyColumn, key)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (!entity) return null;

  const refValue = (entity as unknown as Record<string, unknown>)[refColumn];
  const counts = await Promise.all(
    spec.references.map(({ table, column }) =>
      untypedTable(supabase, table)
        .select(column, { count: "exact", head: true })
        .eq(column, refValue)
    )
  );
  const failed = counts.find((result) => result.error);
  if (failed) throw failed.error;

  return counts.reduce((total, result) => total + (result.count ?? 0), 0);
}
