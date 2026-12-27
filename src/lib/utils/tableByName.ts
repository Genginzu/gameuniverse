import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Table chosen at runtime (e.g. from a config map). The typed client only
 * accepts literal table names, so this keeps the single unavoidable `any`.
 * Use `supabase.from("literal")` whenever the name is known statically.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function tableByName(supabase: SupabaseClient<any>, name: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase.from(name) as ReturnType<SupabaseClient<any>["from"]>;
}
