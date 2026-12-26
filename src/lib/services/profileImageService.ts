/** Swaps a profile image (avatar or banner) after a direct storage upload (`/api/upload/confirm`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { deleteFile } from "@/lib/services/uploadService";
import { isOwnedStorageUrl } from "@/lib/utils/uploadUtils";
import type { ProfileUploadContext } from "@/types/upload";

type Client = SupabaseClient<Database>;
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export interface ProfileImageSwap {
  userId: string;
  context: ProfileUploadContext;
  profileField: "avatar_url" | "banner_url";
  bucket: string;
  publicUrl: string;
}

async function rollbackUpload(publicUrl: string) {
  try {
    await deleteFile(publicUrl);
  } catch (rollbackError) {
    logger.error("Rollback storage delete also failed", { error: rollbackError });
  }
}

/**
 * Points the profile field to the uploaded file, then deletes the previous file
 * (fire and forget, only when it belongs to the user). When the profile update
 * fails the uploaded file is deleted and null is returned.
 */
export async function swapProfileImage(
  supabase: Client,
  swap: ProfileImageSwap
): Promise<ProfileRow | null> {
  const { userId, context, profileField, bucket, publicUrl } = swap;

  const { data: currentProfile } = await supabase
    .from("profiles")
    .select("avatar_url, banner_url")
    .eq("id", userId)
    .single();
  const oldUrl = (currentProfile as Record<string, string | null> | null)?.[profileField] ?? null;

  const { data: updatedProfile, error: updateError } = await supabase
    .from("profiles")
    .update({
      [profileField]: publicUrl,
      updated_at: new Date().toISOString(),
    } as unknown as Record<string, never>)
    .eq("id", userId)
    .select()
    .single();

  if (updateError) {
    logger.error("Profile update failed, rolling back storage upload", {
      error: updateError,
      userId,
      context,
    });
    await rollbackUpload(publicUrl);
    return null;
  }

  // Legacy values may point elsewhere: only delete files that belong to this user.
  if (oldUrl && oldUrl !== publicUrl && isOwnedStorageUrl(oldUrl, bucket, userId)) {
    deleteFile(oldUrl).catch((err) => {
      logger.error("Failed to delete old file from storage", { error: err, oldUrl });
    });
  }
  return updatedProfile;
}
