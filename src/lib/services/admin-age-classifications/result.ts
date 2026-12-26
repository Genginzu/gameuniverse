/** Client and result shapes shared by the admin age-classification services. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

export type AgeClassificationClient = SupabaseClient<Database>;

/** A database failure the route answers with `{ error: message }` and status 500. */
export interface Failed {
  status: "failed";
  message: string;
}

export const failed = (message: string): Failed => ({ status: "failed", message });
