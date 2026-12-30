import type { GameImageKind, UploadContext } from "@/types/upload";

const SUPABASE_PUBLIC_STORAGE_PREFIX = "/storage/v1/object/public/";

/**
 * Generates a unique storage path following the pattern:
 * `{userId}/{timestamp}-{randomId}.{extension}`
 *
 * The bucket is determined separately via `getBucketName`.
 */
export function generateStoragePath(userId: string, extension: string): string {
  const timestamp = Date.now();
  const randomId = Math.random().toString(36).substring(2, 10);
  return `${userId}/${timestamp}-${randomId}.${extension}`;
}

/** Path of an admin game image: `games/{gameId}/{kind}-{timestamp}-{randomId}.{extension}`. */
export function generateGameImagePath(
  gameId: string,
  kind: GameImageKind,
  extension: string
): string {
  const randomId = Math.random().toString(36).substring(2, 10);
  return `games/${gameId}/${kind}-${Date.now()}-${randomId}.${extension}`;
}

/**
 * Resolves the Supabase Storage bucket name from the upload context.
 */
export function getBucketName(context: UploadContext): string {
  const bucketMap: Record<UploadContext, string> = {
    avatars: "avatars",
    banners: "banners",
    "post-images": "post-images",
    "group-images": "group-images",
    "community-images": "community-images",
  };
  return bucketMap[context];
}

/**
 * Extracts the bucket name and storage path from a Supabase Storage public URL.
 *
 * Expected format:
 * `https://{project}.supabase.co/storage/v1/object/public/{bucket}/{path}`
 *
 * Returns `null` if the URL doesn't match the expected Supabase Storage format.
 */
export function extractStoragePathFromUrl(url: string): { bucket: string; path: string } | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return null;

  const prefix = `${supabaseUrl}${SUPABASE_PUBLIC_STORAGE_PREFIX}`;
  if (!url.startsWith(prefix)) return null;

  const remainder = url.slice(prefix.length);
  const slashIndex = remainder.indexOf("/");
  if (slashIndex <= 0) return null;

  const bucket = remainder.substring(0, slashIndex);
  const path = remainder.substring(slashIndex + 1);
  if (!path) return null;

  return { bucket, path };
}

/**
 * True when `url` is a public Storage URL of this project, in `bucket`, under
 * the `${userId}/` folder, with no traversal, query string or encoded chars.
 * Used before trusting or deleting a client-supplied file URL.
 */
export function isOwnedStorageUrl(url: string, bucket: string, userId: string): boolean {
  const extracted = extractStoragePathFromUrl(url);
  if (!extracted || extracted.bucket !== bucket) return false;

  const { path } = extracted;
  if (/[?#%\\]/.test(path) || path.split("/").includes("..")) return false;

  const [folder, ...rest] = path.split("/");
  return folder === userId && rest.length === 1 && rest[0].length > 0;
}

/**
 * Maps a MIME type to its file extension.
 * Returns 'bin' for unknown types.
 */
export function getExtensionFromMimeType(mimeType: string): string {
  const mimeToExtension: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  return mimeToExtension[mimeType] ?? "bin";
}
