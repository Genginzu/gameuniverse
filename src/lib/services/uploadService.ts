import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  extractStoragePathFromUrl,
  generateGameImagePath,
  generateStoragePath,
  getBucketName,
} from "@/lib/utils/uploadUtils";
import {
  GAME_IMAGE_BUCKET,
  type GameImageKind,
  type SignedUploadUrlParams,
  type SignedUploadUrlResult,
} from "@/types/upload";

// Lazy-initialized Supabase admin client (service role) to avoid build-time errors
let _supabaseAdmin: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!_supabaseAdmin) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Missing Supabase environment variables for admin client");
    }
    _supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return _supabaseAdmin;
}

/**
 * Generates a signed upload URL for direct browser-to-Supabase-Storage upload.
 * Returns the signed URL, the final public URL, and the storage path.
 */
export async function generateSignedUploadUrl(
  params: SignedUploadUrlParams
): Promise<SignedUploadUrlResult> {
  const { context, userId, extension } = params;
  return createSignedUploadUrlAt(getBucketName(context), generateStoragePath(userId, extension));
}

/** Signed upload URL for an admin game image, under `games/{gameId}/` in `game-images`. */
export async function generateGameImageUploadUrl(
  gameId: string,
  kind: GameImageKind,
  extension: string
): Promise<SignedUploadUrlResult> {
  return createSignedUploadUrlAt(GAME_IMAGE_BUCKET, generateGameImagePath(gameId, kind, extension));
}

async function createSignedUploadUrlAt(
  bucket: string,
  storagePath: string
): Promise<SignedUploadUrlResult> {
  const { data, error } = await getSupabaseAdmin()
    .storage.from(bucket)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new Error(`Failed to create signed upload URL: ${error?.message ?? "Unknown error"}`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/${storagePath}`;

  return { signedUrl: data.signedUrl, publicUrl, storagePath };
}

/**
 * Deletes a file from Supabase Storage given its public URL.
 * If the path cannot be extracted from the URL, logs a warning and returns.
 */
export async function deleteFile(fileUrl: string): Promise<void> {
  const extracted = extractStoragePathFromUrl(fileUrl);

  if (!extracted) {
    console.warn(`[uploadService] Could not extract storage path from URL: ${fileUrl}`);
    return;
  }

  const { bucket, path } = extracted;
  const { error } = await getSupabaseAdmin().storage.from(bucket).remove([path]);

  if (error) {
    throw new Error(`Failed to delete file: ${error.message}`);
  }
}
