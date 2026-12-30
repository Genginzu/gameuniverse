import { z } from "zod";

import {
  ALLOWED_MIME_TYPES,
  GAME_IMAGE_KINDS,
  MAX_FILE_SIZE_BYTES,
  type AllowedMimeType,
} from "@/types/upload";

export const uploadRequestSchema = z.object({
  context: z.enum(["avatars", "banners", "post-images", "group-images", "community-images"]),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  fileSize: z.number().int().positive().max(MAX_FILE_SIZE_BYTES),
});

/** Signed upload URL request of an admin game image (`/api/admin/games/[id]/images`). */
export const gameImageUploadRequestSchema = z.object({
  kind: z.enum(GAME_IMAGE_KINDS),
  contentType: z.enum(ALLOWED_MIME_TYPES),
  fileSize: z.number().int().positive().max(MAX_FILE_SIZE_BYTES),
});

export const uploadConfirmSchema = z.object({
  context: z.enum(["avatars", "banners"]),
  publicUrl: z
    .string()
    .url()
    .refine((url) => url.includes("/storage/v1/object/public/"), {
      message: "URL must be a valid Supabase Storage public URL",
    }),
});

/** Checks if the MIME type is in ALLOWED_MIME_TYPES */
export function isAllowedMimeType(mimeType: string): mimeType is AllowedMimeType {
  return (ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType);
}

/** Checks if fileSize > 0 and <= MAX_FILE_SIZE_BYTES */
export function isValidFileSize(fileSize: number): boolean {
  return fileSize > 0 && fileSize <= MAX_FILE_SIZE_BYTES;
}
