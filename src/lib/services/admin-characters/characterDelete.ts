import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { revalidateCharacterPages } from "@/lib/isr/revalidatePages";

export type CharacterDeleteResult =
  { status: "ok"; slug: string } | { status: "not_found" } | { status: "error" };

/** Deletes a character; CASCADE removes all related data. */
export async function deleteAdminCharacter(characterId: string): Promise<CharacterDeleteResult> {
  const supabase = await createRouteHandlerClient();

  const db = supabase;

  const { data: existing, error: checkError } = await db
    .from("characters")
    .select("id, slug")
    .eq("id", characterId)
    .single();

  if (checkError || !existing) return { status: "not_found" };

  // CASCADE will handle all related data
  const { error: deleteError } = await db.from("characters").delete().eq("id", characterId);

  if (deleteError) {
    logger.error("Error deleting character", { error: deleteError });
    return { status: "error" };
  }

  revalidateCharacterPages([existing.slug]);

  return { status: "ok", slug: existing.slug };
}
